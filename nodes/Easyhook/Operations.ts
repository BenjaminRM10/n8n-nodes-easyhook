import type { IDataObject, IExecuteFunctions } from "n8n-workflow";
import { easyhookRequest, cleanObject } from "../../shared/EasyhookClient";
import {
  attachFile,
  binaryField,
  choice,
  displayName,
  email,
  integer,
  list,
  readFields,
  resolvePath,
  text,
  type Operation,
} from "../../shared/OperationFields";

const from = text(
  "from",
  "Sender",
  "Number, channel alias or mailbox from List Senders",
);
const to = text("to", "Recipient", "Contact ID or international phone number");
const contact = text(
  "contact",
  "Contact",
  "Copy contact.id from List Conversations",
);
const before = text(
  "before",
  "Before",
  "Copy next_cursor from the previous page unchanged",
);
const limit = integer("limit", "Limit", 1, 100, 20);
const phone = text("phone_id", "Phone ID");
const channel = choice("channel", "Channel", "phone", "whatsapp");
const waba = [
  choice("selector", "Identify Account By", "from", "phone_id", "waba_id"),
  text(
    "account",
    "Account",
    "Sender, phone ID or WhatsApp business account ID matching the selector",
  ),
];
const flowId = text(
  "flow_id",
  "Local Flow ID",
  "Use id from List Flows, not the Meta ID",
);
const consent = [
  text(
    "auto_opt_in_enabled",
    "Automatic Opt-In",
    "Whether to schedule the opt-in Flow after first contact",
    "boolean",
  ),
  text("copy", "Flow Copy", 'JSON object, e.g. {"language":"es"}', "object"),
  list("custom_keywords", "Opt-Out Keywords", "STOP, BAJA"),
];
const hook = text("hook_id", "Webhook ID", "Use id from List Webhooks");
const scope = choice(
  "scope_type",
  "Scope",
  "organization",
  "phone",
  "waba",
  "channel",
);
const events = list("events", "Events", "message.*, status.*");
const key = text(
  "idempotency_key",
  "Idempotency Key",
  "Reuse only when retrying this same request",
);
const endpoint = text(
  "endpoint_id",
  "Endpoint ID",
  "Registered answering endpoint",
);
const call = text("call_id", "Call ID");
const sdp = text(
  "sdp",
  "Session Description (SDP)",
  "WebRTC session description including line breaks",
);
const widget = text("widget_id", "Widget ID", "Active Live Chat widget UUID");
const metadata = text(
  "metadata",
  "Metadata",
  "Non-sensitive JSON object",
  "object",
);

const routingSettings = [
  choice(
    "strategy",
    "Strategy",
    "assigned_then_round_robin",
    "round_robin",
    "api_only",
  ),
  integer("ring_timeout_seconds", "Ring Timeout in Seconds", 8, 30, 15),
  integer("max_attempts", "Maximum Attempts", 1, 20, 3),
  text(
    "owner_admin_fallback",
    "Owner or Admin Fallback",
    "Whether to ring the owner or admins as a fallback",
    "boolean",
  ),
  choice(
    "external_phone_strategy",
    "External Phone Strategy",
    "round_robin",
    "random",
  ),
  text(
    "destinations",
    "Destinations",
    'Array of destinations, e.g. [{"kind":"web","priority":100}]',
    "array",
  ),
];
const callingSender = [
  choice("selector", "Identify Phone By", "from", "phone_id"),
  text("account", "WhatsApp Number or Phone ID"),
];

export const resources = [
  { name: "Account", value: "account" },
  { name: "Call Routing", value: "callRouting" },
  { name: "Conversation", value: "conversation" },
  { name: "Live Chat", value: "liveChat" },
  { name: "Telecom", value: "telecom" },
  { name: "Webhook", value: "webhook" },
  { name: "WhatsApp Calling", value: "whatsappCalling" },
  { name: "WhatsApp Consent", value: "consent" },
  { name: "WhatsApp Flow", value: "flow" },
];

export const operations: Operation[] = [
  {
    resource: "account",
    value: "getAccount",
    name: "Get Account",
    action: "Check API key scopes and sender restrictions",
    method: "GET",
    path: "/me",
    required: [],
  },
  {
    resource: "account",
    value: "listSenders",
    name: "List Senders",
    action: "List allowed numbers and connected channels",
    method: "GET",
    path: "/senders",
    required: [],
  },
  {
    resource: "account",
    value: "senderHealth",
    name: "Get Sender Health",
    action: "Check a connection before sending",
    method: "GET",
    path: "/senders/:account_id/health",
    required: [
      text("account_id", "Account ID", "Copy account_id from List Senders"),
    ],
  },
  {
    resource: "account",
    value: "upsertContact",
    name: "Save Contact Name",
    action: "Update a WhatsApp contact in Easyhook only",
    method: "PUT",
    path: "/contacts",
    required: [from, contact],
    optional: [
      text("full_name", "Full Name"),
      text("preferred_name", "Preferred Name"),
    ],
  },
  {
    resource: "conversation",
    value: "listConversations",
    name: "List Conversations",
    action: "Get a page of WhatsApp conversations or email threads",
    method: "GET",
    path: "/conversations",
    required: [from],
    optional: [limit, before],
  },
  {
    resource: "conversation",
    value: "getMessages",
    name: "Get Messages",
    action: "Read messages and attachment references for a contact",
    method: "GET",
    path: "/conversations/:contact/messages",
    required: [from, contact],
    optional: [
      limit,
      before,
      text("thread_id", "Thread ID", "Select one email thread"),
    ],
  },
  {
    resource: "conversation",
    value: "waitForMessage",
    name: "Wait for Message",
    action: "Wait for inbound WhatsApp messages after one cursor",
    method: "GET",
    path: "/conversations/:contact/messages/wait",
    required: [from, contact],
    optional: [
      text(
        "after_id",
        "After Message ID",
        "Last processed provider message ID",
      ),
      text("after", "After", "ISO timestamp when no message ID is available"),
      integer("timeout_seconds", "Timeout in Seconds", 1, 300, 60),
      integer("limit", "Limit", 1, 20, 1),
    ],
  },
  {
    resource: "scheduledMessage",
    value: "getScheduled",
    name: "Get Status",
    action: "Check scheduled delivery before cancellation",
    method: "GET",
    path: "/scheduled-messages/:scheduled_message_id",
    required: [text("scheduled_message_id", "Scheduled Message ID")],
  },
  {
    resource: "media",
    value: "sendChannelFile",
    name: "Send Temporary File",
    action: "Send binary data directly to Messenger or Instagram",
    method: "POST",
    path: "/messages/channel/media/upload",
    required: [
      from,
      to,
      binaryField,
      choice(
        "type",
        "File Type",
        "document",
        "image",
        "audio",
        "video",
        "file",
      ),
    ],
    optional: [key],
  },
  {
    resource: "template",
    value: "uploadHeader",
    name: "Upload Header Media",
    action: "Get a header example handle from binary data",
    method: "POST",
    path: "/templates/media",
    required: [...waba, binaryField],
    optional: [
      text("template_name", "Template Name"),
      text("template_language", "Template Language"),
      choice("media_type", "Media Type", "image", "video", "document"),
    ],
  },
  {
    resource: "template",
    value: "deleteTemplate",
    name: "Delete",
    action: "Delete a template using its local ID",
    method: "POST",
    path: "/templates/delete",
    required: [
      ...waba,
      text("template_id", "Local Template ID", "Use id from List Templates"),
    ],
  },
  {
    resource: "flow",
    value: "listFlows",
    name: "List",
    action: "List WhatsApp Flows and their local IDs",
    method: "GET",
    path: "/flows",
    required: waba,
  },
  {
    resource: "flow",
    value: "syncFlows",
    name: "Sync From Meta",
    action: "Refresh the local Flow catalog",
    method: "POST",
    path: "/flows/sync",
    required: waba,
  },
  {
    resource: "flow",
    value: "createFlow",
    name: "Create",
    action: "Create a draft WhatsApp Flow",
    method: "POST",
    path: "/flows",
    required: [
      ...waba,
      text("name", "Flow Name"),
      list("categories", "Categories", "SURVEY, OTHER"),
    ],
    optional: [
      text(
        "flow_json",
        "Flow Definition",
        "WhatsApp Flow JSON with screens",
        "object",
      ),
      text("endpoint_uri", "Data Exchange URL"),
    ],
  },
  {
    resource: "flow",
    value: "deleteFlow",
    name: "Delete",
    action: "Delete a draft or deprecate a published Flow",
    method: "DELETE",
    path: "/flows/:flow_id",
    required: [...waba, flowId],
  },
  {
    resource: "flow",
    value: "publishFlow",
    name: "Publish",
    action: "Publish a draft WhatsApp Flow",
    method: "POST",
    path: "/flows/:flow_id/publish",
    required: [...waba, flowId],
  },
  {
    resource: "flow",
    value: "getSubmissions",
    name: "List Submissions",
    action: "Read responses submitted to one Flow",
    method: "GET",
    path: "/flows/:flow_id/submissions",
    required: [...waba, flowId],
  },
  {
    resource: "consent",
    value: "getConsentConfig",
    name: "Get Settings",
    action: "Read managed opt-in and opt-out settings",
    method: "GET",
    path: "/consent/config",
    required: waba,
  },
  {
    resource: "consent",
    value: "updateConsent",
    name: "Update Settings",
    action: "Save changes before publishing consent Flows",
    method: "PATCH",
    path: "/consent/config",
    required: waba,
    optional: consent,
  },
  {
    resource: "consent",
    value: "enableConsent",
    name: "Enable",
    action: "Publish managed consent Flows and activate them",
    method: "POST",
    path: "/consent/enable",
    required: waba,
    optional: consent,
  },
  {
    resource: "webhook",
    value: "listWebhooks",
    name: "List",
    action: "List existing delivery subscriptions",
    method: "GET",
    path: "/webhooks",
    required: [],
  },
  {
    resource: "webhook",
    value: "getWebhook",
    name: "Get",
    action: "Inspect one webhook subscription",
    method: "GET",
    path: "/webhooks/:hook_id",
    required: [hook],
  },
  {
    resource: "webhook",
    value: "getOptions",
    name: "Get Options",
    action: "Discover valid providers, scopes and events",
    method: "GET",
    path: "/webhooks/options",
    required: [
      {
        ...text("provider", "Provider", "Use * for all providers"),
        initial: "*",
      },
      scope,
    ],
  },
  {
    resource: "webhook",
    value: "createWebhook",
    name: "Create",
    action: "Subscribe an HTTPS endpoint and receive its one-time secret",
    method: "POST",
    path: "/webhooks",
    required: [
      text("name", "Webhook Name"),
      text("url", "HTTPS URL"),
      list("providers", "Providers", "whatsapp, telegram"),
      events,
      scope,
      choice(
        "auth_type",
        "Authentication",
        "hmac",
        "bearer",
        "custom_header",
        "none",
      ),
    ],
    optional: [
      text(
        "from",
        "Scope Sender",
        "Required outside organization scope. For email, use the mailbox address from List Senders.",
      ),
      text("auth_header_name", "Custom Header Name"),
    ],
  },
  {
    resource: "webhook",
    value: "updateEvents",
    name: "Replace Events",
    action: "Replace event filters on one subscription",
    method: "PATCH",
    path: "/webhooks/:hook_id",
    required: [hook, events],
  },
  {
    resource: "webhook",
    value: "pauseWebhook",
    name: "Pause",
    action: "Stop deliveries while preserving the subscription",
    method: "POST",
    path: "/webhooks/:hook_id/pause",
    required: [hook],
  },
  {
    resource: "webhook",
    value: "resumeWebhook",
    name: "Resume",
    action: "Restart deliveries for a paused subscription",
    method: "POST",
    path: "/webhooks/:hook_id/resume",
    required: [hook],
  },
  {
    resource: "webhook",
    value: "deleteWebhook",
    name: "Delete",
    action: "Remove a subscription permanently",
    method: "DELETE",
    path: "/webhooks/:hook_id",
    required: [hook],
  },
  {
    resource: "webhook",
    value: "retryDeliveries",
    name: "Retry Failed Deliveries",
    action: "Requeue failed deliveries for a webhook",
    method: "POST",
    path: "/webhooks/:hook_id/replay",
    required: [hook, integer("limit", "Limit", 1, 100, 100)],
    optional: [text("sync_id", "Sync ID")],
  },
  {
    resource: "webhook",
    value: "startReplay",
    name: "Replay History",
    action: "Start replaying WhatsApp history or contacts",
    method: "POST",
    path: "/webhooks/:hook_id/history-replays",
    required: [
      hook,
      phone,
      choice("replay_type", "Replay Type", "history", "contacts"),
    ],
    optional: [integer("max_events", "Maximum Events", 1, 100000, 100)],
  },
  {
    resource: "webhook",
    value: "getReplay",
    name: "Get Replay Status",
    action: "Check progress of a history replay",
    method: "GET",
    path: "/webhooks/:hook_id/history-replays/:replay_id",
    required: [hook, text("replay_id", "Replay ID")],
  },
  {
    resource: "telecom",
    value: "getCapabilities",
    name: "Get Capabilities",
    action: "Check telecom availability for this organization",
    method: "GET",
    path: "/telecom/capabilities",
    required: [],
  },
  {
    resource: "telecom",
    value: "listNumbers",
    name: "List Numbers",
    action: "List numbers already connected to the organization",
    method: "GET",
    path: "/telecom/numbers",
    required: [],
  },
  {
    resource: "telecom",
    value: "searchNumbers",
    name: "Search Available Numbers",
    action: "Look up available numbers and prices without ordering",
    method: "GET",
    path: "/telecom/numbers/available",
    required: [
      text("country_code", "Country Code", "Two letters, e.g. MX"),
      choice(
        "number_type",
        "Number Type",
        "local",
        "toll_free",
        "mobile",
        "national",
        "shared_cost",
        "landline",
      ),
    ],
    optional: [
      text("area_code", "Area Code"),
      text("contains", "Contains"),
      list("capabilities", "Capabilities", "voice.inbound, sms.outbound"),
      integer("limit", "Limit", 1, 50, 20),
    ],
  },
  {
    resource: "callRouting",
    value: "getRouting",
    name: "Get Policy",
    action: "Inspect inbound call routing for a number",
    method: "GET",
    path: "/call-routing",
    required: [phone, channel],
  },
  {
    resource: "callRouting",
    value: "updateRouting",
    name: "Update Policy",
    action: "Change inbound call routing for a number",
    method: "PATCH",
    path: "/call-routing",
    required: [phone, channel],
    optional: routingSettings,
  },
  {
    resource: "callRouting",
    value: "getDefaultRouting",
    name: "Get Organization Policy",
    action: "Read the organization default for inbound calls",
    method: "GET",
    path: "/call-routing",
    required: [],
  },
  {
    resource: "callRouting",
    value: "updateDefaultRouting",
    name: "Update Organization Policy",
    action: "Change the default routing policy across the organization",
    method: "PATCH",
    path: "/call-routing",
    required: [],
    optional: routingSettings,
  },
  {
    resource: "whatsappCalling",
    value: "getSettings",
    name: "Get Settings",
    action: "Read WhatsApp calling settings",
    method: "GET",
    path: "/whatsapp/calling/settings",
    required: [...callingSender],
  },
  {
    resource: "whatsappCalling",
    value: "updateSettings",
    name: "Update Settings",
    action: "Enable or disable WhatsApp calling",
    method: "PATCH",
    path: "/whatsapp/calling/settings",
    required: [
      ...callingSender,
      choice("status", "Calling", "ENABLED", "DISABLED"),
    ],
    optional: [
      choice(
        "call_icon_visibility",
        "Call Icon Visibility",
        "DEFAULT",
        "DISABLE_ALL",
      ),
      choice(
        "callback_permission_status",
        "Callback Permission",
        "ENABLED",
        "DISABLED",
      ),
    ],
  },
  {
    resource: "whatsappCalling",
    value: "getPermission",
    name: "Check Permission",
    action: "Check whether the contact can be called",
    method: "GET",
    path: "/whatsapp/calling/permissions",
    required: [...callingSender, to],
  },
  {
    resource: "whatsappCalling",
    value: "requestPermission",
    name: "Request Permission",
    action: "Ask a contact to allow a WhatsApp call",
    method: "POST",
    path: "/whatsapp/calling/permissions",
    required: [...callingSender, to, text("body", "Permission Message"), key],
  },
  {
    resource: "voiceCall",
    value: "registerEndpoint",
    name: "Register Endpoint",
    action: "Register or heartbeat an answering endpoint",
    method: "POST",
    path: "/call-endpoints",
    required: [
      text("endpoint_key", "Stable Endpoint Key"),
      choice("kind", "Endpoint Type", "web", "android", "ios", "api", "sip"),
      choice("owner", "Identify Agent By", "user_id", "external_agent_id"),
      text("agent", "Agent ID"),
    ],
    optional: [
      choice("status", "Status", "available", "busy", "offline", "away"),
      text("provider_credential_id", "Provider Credential ID"),
      text("provider_address", "Provider Address", "Validated SIP URI"),
      metadata,
    ],
  },
  {
    resource: "voiceCall",
    value: "issueToken",
    name: "Issue Endpoint Token",
    action: "Get a short-lived answering endpoint token",
    method: "POST",
    path: "/call-endpoints/:endpoint_id/token",
    required: [endpoint],
  },
  {
    resource: "voiceCall",
    value: "startHumanCall",
    name: "Start Human Call",
    action: "Start a billable telephone or WhatsApp call",
    method: "POST",
    path: "/calls",
    required: [
      from,
      to,
      channel,
      integer(
        "max_duration_seconds",
        "Maximum Duration in Seconds",
        30,
        14400,
        60,
      ),
      key,
    ],
    optional: [endpoint, sdp, phone],
  },
  {
    resource: "voiceCall",
    value: "getSignaling",
    name: "Get Signaling",
    action: "Read outbound WhatsApp call signaling",
    method: "GET",
    path: "/calls/:call_id/signaling",
    required: [call],
  },
  {
    resource: "voiceCall",
    value: "controlCall",
    name: "Answer or Decline",
    action: "Claim, pre-accept, accept or decline an inbound call",
    method: "POST",
    path: "/calls/:call_id/actions/:action",
    required: [
      call,
      choice("action", "Action", "claim", "pre-accept", "accept", "decline"),
      endpoint,
      key,
    ],
    optional: [sdp],
  },
  {
    resource: "liveChat",
    value: "createIdentity",
    name: "Create Identity Token",
    action: "Sign an application user into a widget",
    method: "POST",
    path: "/live-chat/identity-tokens",
    required: [widget, text("external_user_id", "External User ID")],
    optional: [
      displayName,
      email,
      list("roles", "Roles", "member, moderator"),
      metadata,
    ],
  },
  {
    resource: "liveChat",
    value: "createConversation",
    name: "Create Conversation",
    action: "Start a direct or group application conversation",
    method: "POST",
    path: "/live-chat/app/conversations",
    required: [
      widget,
      text("from", "Creator External User ID"),
      choice("kind", "Conversation Type", "direct", "group"),
      list("members", "Member IDs", "user_2, user_3"),
    ],
    optional: [text("title", "Group Title")],
  },
];

export async function executePublicOperation(
  ctx: IExecuteFunctions,
  index: number,
  op: Operation,
): Promise<IDataObject> {
  const data = readFields(ctx, index, op);
  let query: IDataObject | undefined;
  const headers = data.idempotency_key
    ? { "Idempotency-Key": data.idempotency_key }
    : undefined;
  delete data.idempotency_key;
  if (data.selector) {
    data[String(data.selector)] = data.account;
    delete data.selector;
    delete data.account;
  }
  switch (op.value) {
    case "upsertContact":
      if (!data.full_name && !data.preferred_name)
        throw new Error(
          "Set Full Name or Preferred Name in Additional Options",
        );
      data.target = "easyhook";
      break;
    case "waitForMessage":
      if (data.after && data.after_id)
        throw new Error("Choose either After or After Message ID");
      data.timeout_seconds ??= 60;
      data.limit ??= 1;
      break;
    case "uploadHeader":
      if (
        [data.template_name, data.template_language, data.media_type].filter(
          Boolean,
        ).length % 3
      )
        throw new Error(
          "Provide Template Name, Template Language and Media Type together or omit all three",
        );
      await attachFile(ctx, index, data);
      break;
    case "sendChannelFile":
      await attachFile(ctx, index, data);
      break;
    case "updateConsent":
      if (Object.keys(data).length === 1)
        throw new Error(
          "Choose at least one consent setting in Additional Options",
        );
      break;
    case "createWebhook":
      if (!/^https:\/\//i.test(String(data.url)))
        throw new Error("Supply a public HTTPS URL");
      if (data.scope_type !== "organization" && !data.from)
        throw new Error(
          "Add Scope Sender. Use the mailbox address for email or a sender from Get Options.",
        );
      if (data.auth_type === "custom_header" && !data.auth_header_name)
        throw new Error("Add Custom Header Name");
      data.scope = cleanObject({
        type: data.scope_type,
        from: data.scope_type === "organization" ? undefined : data.from,
      });
      delete data.scope_type;
      delete data.from;
      break;
    case "updateDefaultRouting":
      if (!Object.keys(data).length)
        throw new Error(
          "Choose a default routing setting in Additional Options",
        );
      break;
    case "updateRouting":
      query = { phone_id: data.phone_id, channel: data.channel };
      delete data.phone_id;
      delete data.channel;
      if (!Object.keys(data).length)
        throw new Error("Choose a routing setting in Additional Options");
      break;
    case "registerEndpoint":
      data[String(data.owner)] = data.agent;
      delete data.owner;
      delete data.agent;
      break;
    case "startHumanCall":
      data.handler = "human";
      if (data.channel === "phone") {
        if (!data.endpoint_id)
          throw new Error("Add Endpoint ID from Register Endpoint");
        for (const name of ["from", "to"])
          if (/^\d+$/.test(String(data[name]))) data[name] = "+" + data[name];
      } else {
        if (!data.sdp)
          throw new Error("Add a WebRTC SDP offer in Additional Options");
        data.session = { sdp_type: "offer", sdp: data.sdp };
      }
      delete data.sdp;
      break;
    case "controlCall":
      if (["accept", "pre-accept"].includes(String(data.action)) && !data.sdp)
        throw new Error("Add the WebRTC SDP answer in Additional Options");
      break;
    case "createConversation":
      if (data.kind === "group" && !data.title)
        throw new Error("Add Group Title in Additional Options");
      break;
  }
  const path = "/v1" + resolvePath(op.path, data);
  const read = op.method === "GET" || op.method === "DELETE";
  if (read && Object.keys(data).length) query = data;
  return easyhookRequest.call(
    ctx,
    op.method,
    path,
    read ? undefined : data,
    query,
    headers,
  );
}

import type {
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  IHttpRequestOptions,
} from "n8n-workflow";
import { easyhookApiError } from "../../shared/EasyhookClient";
import {
  attachFile,
  binaryField,
  choice,
  displayName,
  email,
  integer,
  readFields,
  resolvePath,
  text,
  type Operation,
} from "../../shared/OperationFields";

const secret = (
  key: string,
  label: string,
  hint = "Use a trusted expression and disable execution data retention",
) => text(key, label, hint, "password");
const origin = text(
  "origin",
  "Widget Origin",
  "Allowed HTTPS origin, e.g. https://example.org",
);
const visitor = [
  origin,
  secret(
    "access_token",
    "Visitor Access Token",
    "Use access_token from Start Session or Refresh Session",
  ),
];
const conversation = text(
  "conversation_id",
  "Conversation ID",
  "Use an ehconv_ ID for app chat or omit for support",
);
const token = secret(
  "token",
  "Onboarding Token",
  "Use the onb_ token or the trusted session URL from Easyhook Onboarding",
);
const oauth = [
  token,
  secret("code", "Authorization Code"),
  text("redirect_uri", "Redirect URI"),
];
const body = text("body", "Message Text");
const message = text("message_id", "Message ID", "Copy id from Get Messages");
const chat = "/live-chat/sessions";
const current = chat + "/current";
const onboarding = "/onboarding/sessions/:token";

export const sessions: Operation[] = [
  {
    resource: "visitor",
    value: "startSession",
    name: "Start Session",
    action: "Start a visitor session for an allowed widget origin",
    method: "POST",
    path: chat,
    required: [
      origin,
      text(
        "public_key",
        "Widget Public Key",
        "Widget key starting with eh_chat_pk_",
      ),
    ],
    optional: [
      displayName,
      email,
      secret("identity_token", "Identity Token"),
      secret("turnstile_token", "Turnstile Token"),
    ],
  },
  {
    resource: "visitor",
    value: "refreshSession",
    name: "Refresh Session",
    action: "Rotate both visitor tokens with the latest refresh token",
    method: "POST",
    path: chat + "/refresh",
    required: [origin, secret("refresh_token", "Visitor Refresh Token")],
  },
  {
    resource: "visitor",
    value: "listChats",
    name: "List Conversations",
    action: "Get the conversations visible to this visitor",
    method: "GET",
    path: current + "/conversations",
    required: visitor,
  },
  {
    resource: "visitor",
    value: "readChat",
    name: "Get Messages",
    action: "Read app or support messages as the visitor",
    method: "GET",
    path: current + "/messages",
    required: visitor,
    optional: [
      conversation,
      integer("limit", "Limit", 1, 100, 20),
      text("after", "After", "ISO timestamp"),
    ],
  },
  {
    resource: "visitor",
    value: "chatState",
    name: "Get State",
    action: "Check the state of an app or support conversation",
    method: "GET",
    path: current + "/state",
    required: visitor,
    optional: [conversation],
  },
  {
    resource: "visitor",
    value: "sendChat",
    name: "Send Message",
    action: "Send text or a binary file as the visitor",
    method: "POST",
    path: current + "/messages",
    required: [
      ...visitor,
      text(
        "client_message_id",
        "Client Message ID",
        "Stable unique ID of 8 to 128 characters",
      ),
      choice(
        "type",
        "Message Type",
        "text",
        "document",
        "image",
        "audio",
        "video",
        "sticker",
      ),
    ],
    optional: [
      conversation,
      body,
      binaryField,
      text("reply_to", "Reply to Message ID"),
      text("forwarded_from", "Forwarded Message ID"),
    ],
  },
  {
    resource: "visitor",
    value: "actOnChat",
    name: "Update Message",
    action: "Edit, delete, react, mark read or indicate typing",
    method: "POST",
    path: current + "/actions",
    required: [
      ...visitor,
      text(
        "client_action_id",
        "Client Action ID",
        "Stable unique ID of 8 to 128 characters",
      ),
      choice(
        "action",
        "Action",
        "read",
        "typing",
        "reaction",
        "edit",
        "delete",
      ),
    ],
    optional: [conversation, message, body, text("emoji", "Emoji")],
  },
  {
    resource: "visitor",
    value: "downloadChat",
    name: "Download Attachment",
    action: "Download visitor media into the data binary field",
    method: "GET",
    path: current + "/media/:media_asset_id",
    required: [...visitor, text("media_asset_id", "Media Asset ID")],
  },
  {
    resource: "hosted",
    value: "getSession",
    name: "Get Session",
    action: "Inspect a hosted onboarding session",
    method: "GET",
    path: onboarding,
    required: [token],
  },
  {
    resource: "hosted",
    value: "startOAuth",
    name: "Start OAuth",
    action: "Get the authorization URL for a supported channel",
    method: "POST",
    path: onboarding + "/oauth/start",
    required: [token],
    optional: [
      text(
        "site_id",
        "Mercado Libre Site ID",
        "Required for Mercado Libre, e.g. MLM",
      ),
    ],
  },
  {
    resource: "hosted",
    value: "completeSignup",
    name: "Complete WhatsApp Signup",
    action: "Complete WhatsApp embedded signup",
    method: "POST",
    path: onboarding + "/complete",
    required: oauth,
    optional: [
      text("waba_id", "WhatsApp Business Account ID"),
      text("business_id", "Business ID"),
      text("phone_number_id", "Phone Number ID"),
      text("event", "Event"),
    ],
  },
  {
    resource: "hosted",
    value: "connectMeta",
    name: "Connect Messenger or Instagram",
    action: "Exchange an authorization code for the hosted channel",
    method: "POST",
    path: onboarding + "/connect",
    required: oauth,
  },
  {
    resource: "hosted",
    value: "selectPage",
    name: "Select Meta Page",
    action: "Complete a pending page selection",
    method: "POST",
    path: onboarding + "/connect",
    required: [
      token,
      secret("selection_token", "Selection Token"),
      text("page_id", "Page ID"),
    ],
  },
  {
    resource: "hosted",
    value: "connectTelegram",
    name: "Connect Telegram",
    action: "Connect a bot to the hosted session",
    method: "POST",
    path: onboarding + "/connect",
    required: [token, secret("bot_token", "Bot Token")],
  },
  {
    resource: "hosted",
    value: "connectMailbox",
    name: "Connect IMAP and SMTP",
    action: "Connect a mailbox to the hosted session",
    method: "POST",
    path: onboarding + "/connect",
    required: [
      token,
      email,
      text("imap_host", "IMAP Host"),
      secret("imap_password", "IMAP Password"),
      text("smtp_host", "SMTP Host"),
      secret("smtp_password", "SMTP Password"),
    ],
    optional: [
      text("imap_user", "IMAP User"),
      integer("imap_port", "IMAP Port", 1, 65535, 993),
      text("smtp_user", "SMTP User"),
      integer("smtp_port", "SMTP Port", 1, 65535, 465),
    ],
  },
];

function prepareHosted(data: IDataObject) {
  const token = String(data.token).match(
    /^(?:https:\/\/[^/?#]+\/connect\/onboarding\/)?(onb_[A-Za-z0-9_-]+)$/,
  );
  if (!token)
    throw new Error("Use the hosted onboarding URL or its onb_ token");
  data.token = token[1];
  if (data.imap_host) {
    for (const protocol of ["imap", "smtp"]) {
      const settings: IDataObject = {};
      for (const field of ["host", "password", "port", "user"]) {
        const key = protocol + "_" + field;
        if (data[key] !== undefined) settings[field] = data[key];
        delete data[key];
      }
      data[protocol] = settings;
    }
  }
}

function prepareVisitor(data: IDataObject, headers: IDataObject, path: string) {
  const origin = String(data.origin);
  if (!/^https?:\/\/[^/?#@\s]+\/?$/.test(origin))
    throw new Error("Set the allowed widget origin without a path");
  headers.Origin = new URL(origin).origin;
  delete data.origin;
  if (data.access_token) {
    if (!/^eh_chat_session_[A-Za-z0-9_-]+$/.test(String(data.access_token)))
      throw new Error("Pass a visitor access token from Start Session");
    headers.Authorization = "Bearer " + data.access_token;
    delete data.access_token;
  }
  if (
    data.refresh_token &&
    !/^eh_chat_refresh_[A-Za-z0-9_-]+$/.test(String(data.refresh_token))
  )
    throw new Error("Use the latest visitor refresh token");
  if (
    data.public_key &&
    !/^eh_chat_pk_[A-Za-z0-9_-]+$/.test(String(data.public_key))
  )
    throw new Error("Use the public widget key starting with eh_chat_pk_");
  if (data.conversation_id) {
    if (!/^ehconv_[A-Za-z0-9_-]+$/.test(String(data.conversation_id)))
      throw new Error("Copy a conversation ID from List Conversations");
    return path.replace(current, current + "/conversations/:conversation_id");
  }
  return path;
}

// Session requests have a separate transport. No organization credential or shared visitor state.
export async function executeSession(
  ctx: IExecuteFunctions,
  index: number,
  op: Operation,
): Promise<INodeExecutionData> {
  const data = readFields(ctx, index, op);
  const headers: IDataObject = {};
  let path = op.path;
  if (op.resource === "hosted") prepareHosted(data);
  else path = prepareVisitor(data, headers, path);
  if (op.value === "sendChat") {
    if (data.type !== "text") await attachFile(ctx, index, data);
    else if (!data.body || data.binary_property)
      throw new Error(
        "Add Message Text for text messages or choose a file type",
      );
  }
  if (op.value === "actOnChat") {
    if (
      ["edit", "delete", "reaction"].includes(String(data.action)) &&
      !data.message_id
    )
      throw new Error("Add Message ID from Get Messages");
    if (data.action === "edit" && !data.body)
      throw new Error("Add the replacement Message Text");
    if (data.action === "reaction" && !data.emoji)
      throw new Error("Add Emoji for a reaction");
  }
  const binary = op.value === "downloadChat";
  const options: IHttpRequestOptions = {
    method: op.method,
    url: "https://api.easyhook.dev/v1" + resolvePath(path, data),
    headers,
    disableFollowRedirect: true,
    ...(op.method === "GET" ? { qs: data } : { body: data }),
    ...(binary ? { encoding: "arraybuffer" } : { json: true }),
  };
  let result;
  try {
    result = await ctx.helpers.httpRequest(options);
  } catch (error) {
    throw easyhookApiError(ctx, error, true);
  }
  if (!binary) return { json: result as IDataObject };
  const bytes = Buffer.from(result as ArrayBuffer);
  return {
    json: { downloaded: true, bytes: bytes.length },
    binary: { data: await ctx.helpers.prepareBinaryData(bytes) },
  };
}

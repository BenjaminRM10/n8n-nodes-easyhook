const { NodeHelpers } = require("n8n-workflow");
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { Easyhook } = require("./dist/nodes/Easyhook/Easyhook.node.js");
const {
  EasyhookSession,
} = require("./dist/nodes/Easyhook/EasyhookSession.node.js");

const org = new Easyhook();
const session = new EasyhookSession();
const base = "https://api.easyhook.dev";
const input = {
  accountId: "sender1",
  contact: "user@example.org",
  from: "12025550100",
  to: "12025550123",
  scheduledMessageId: "scheduled1",
  mediaAssetId: "asset1",
  flowId: "flow1",
  hookId: "hook1",
  replayId: "replay1",
  callId: "call1",
  endpointId: "endpoint1",
  token: "onb_example",
  emailDraftId: "draft1",
  idempotencyKey: "request-1234",
  voiceCallIdempotencyKey: "request-1234",
  phoneId: "phone1",
  account: "12025550100",
  countryCode: "MX",
  agent: "agent1",
  endpointKey: "worker1",
  body: "Example",
  name: "Sample",
  type: "document",
  binaryProperty: "data",
  mediaType: "document",
  templateId: "template1",
  templateSource: "manual",
  templateName: "sample",
  templateLanguage: "en",
  templateCreateComponents: '[{"type":"BODY","text":"Example"}]',
  templateCreateName: "sample",
  templateCreateLanguage: "en",
  templateCreateCategory: "UTILITY",
  templateParameterFormat: "POSITIONAL",
  flowName: "sample",
  flowBody: "Example",
  flowCta: "Open",
  flowData: { field: [{ name: "screen", value: "START" }] },
  emailReplyToMessageId: "message1",
  emailSubject: "Sample",
  emailBody: "Example",
  emailAction: "mark_read",
  messageId: "message1",
  replyBody: "Example",
  messageControlAdditionalOptions: { messageId: "message1" },
  quickReplies: { reply: [{ title: "Yes", payload: "yes" }] },
  interactiveButtons: { button: [{ title: "Yes", payload: "yes" }] },
  mediaDownloadUrl: "/v1/media/asset1/download",
  uploadSource: "binary",
  binaryPropertyName: "data",
  uploadName: "sample",
  mediaReferenceType: "media_name",
  mediaName: "sample",
  consentEvidence: "{}",
  consentScope: "service",
  consentSource: "example",
  consentMode: "opt_in",
  voiceConsentEvidence: "{}",
  voiceConsentSource: "example",
  voiceConsentStatus: "opt_in",
  voiceConsentCapturedAt: "2026-01-01T00:00:00Z",
  maxDurationSeconds: 60,
  startHumanCallOptions: { endpointId: "endpoint1" },
  controlCallOptions: { sdp: "answer" },
  upsertContactOptions: { preferredName: "Ada" },
  updateConsentOptions: { autoOptInEnabled: false },
  updateDefaultRoutingOptions: { ownerAdminFallback: false },
  updateRoutingOptions: { strategy: "round_robin" },
  onboardingAdditionalOptions: {
    expiresInSeconds: 600,
    customerName: "Ada",
    customerEmail: "ada@example.org",
    metadata: '{"example":true}',
  },
  categories: "SURVEY, OTHER",
  events: "message.*, status.*",
  providers: "whatsapp",
  url: "https://example.org/hooks",
  widgetId: "widget1",
  externalUserId: "user1",
  members: "user2, user3",
  origin: "https://example.org",
  publicKey: "eh_chat_pk_example",
  accessToken: "eh_chat_session_example",
  refreshToken: "eh_chat_refresh_example",
  code: "sample",
  redirectUri: "https://example.org/done",
  selectionToken: "choice",
  pageId: "page1",
  botToken: "bot",
  email: "ada@example.org",
  imapHost: "imap.example.org",
  smtpHost: "smtp.example.org",
  imapPassword: "fake",
  smtpPassword: "fake",
  clientMessageId: "message-01",
  clientActionId: "action-01",
  sendChatOptions: { body: "Example" },
};

function client(resource) {
  return ["visitor", "hosted"].includes(resource) ? session : org;
}
async function run(params, { fail = false, handler } = {}) {
  const rows = Array.isArray(params) ? params : [params];
  const requests = [];
  const submit = async (auth, options) => {
    requests.push({ auth, ...options });
    if (handler) return handler(options);
    return options.encoding === "arraybuffer"
      ? Buffer.from("pdf")
      : { ok: true };
  };
  const ctx = {
    getNode: () => ({ name: "test", type: "easyhook", parameters: rows[0] }),
    getNodeParameter: (name, i, fallback) => rows[i][name] ?? fallback,
    getInputData: () => rows.map(() => ({ json: {} })),
    continueOnFail: () => fail,
    helpers: {
      httpRequestWithAuthentication: (credential, options) =>
        submit(credential, options),
      httpRequest: (options) => submit(null, options),
      assertBinaryData: () => ({
        fileName: "sample.pdf",
        mimeType: "application/pdf",
      }),
      getBinaryDataBuffer: async () => Buffer.from("pdf"),
      prepareBinaryData: async (buffer) => ({
        data: buffer.toString("base64"),
        mimeType: "application/pdf",
      }),
    },
  };
  const [output] = await client(rows[0].resource).execute.call(ctx);
  return { requests, output };
}

const inventory = readFileSync(__dirname + "/docs/inventory.md", "utf8")
  .split("\n")
  .filter((line) => line.startsWith("| `"))
  .map((line) =>
    line
      .replaceAll("`", "")
      .split("|")
      .slice(1, 4)
      .map((cell) => cell.trim()),
  );
const tested = new Set();
for (const [route, actions, status] of inventory) {
  if (status.startsWith("Excluded") || status === "Canonical alias") continue;
  const [method, path] = route.split(" ");
  for (const id of actions.split(", ")) {
    const [resource, operation] = id.split(".");
    tested.add(id);
    test(id + " " + route, async () => {
      const params = { ...input, resource, operation };
      if (operation === "sendChat") params.type = "text";
      if (path.endsWith("humanized-text"))
        params.humanizedDelivery = "humanized";
      if (operation === "controlCall") params.action = path.split("/").pop();
      if (path.includes(":conversationId")) {
        params.conversationId = "ehconv_example";
        const options = operation + "Options";
        params[options] = {
          ...params[options],
          conversationId: params.conversationId,
        };
      }
      const description = client(resource).description;
      const visible = NodeHelpers.getNodeParameters(
        description.properties,
        params,
        true,
        false,
        { typeVersion: 1 },
        description,
      );
      const { requests, output } = await run(visible);
      assert.equal(requests.length, 1);
      const request = requests[0];
      assert.equal(request.method, method);
      assert.equal(
        request.url,
        base +
          path.replace(/:(\w+)/g, (_, key) =>
            encodeURIComponent(key === "draftId" ? "draft1" : params[key]),
          ),
      );
      assert.equal(
        request.auth,
        client(resource) === session ? null : "easyhookApi",
      );
      assert.deepEqual(output[0].pairedItem, { item: 0 });
      if (method === "GET" || method === "DELETE")
        assert.equal(request.body, undefined);
      else assert.ok(request.body);
      if (client(resource) === session) {
        assert.equal(request.disableFollowRedirect, true);
        const authenticated = path.includes("/sessions/current/");
        assert.equal(
          request.headers.Authorization,
          authenticated ? "Bearer " + input.accessToken : undefined,
        );
        assert.equal(
          request.headers.Origin,
          resource === "visitor" ? input.origin : undefined,
        );
        for (const key of [
          "access_token",
          "token",
          "origin",
          "conversation_id",
        ])
          assert.ok(!(key in (request.body ?? request.qs)));
      }
      if (request.encoding === "arraybuffer")
        assert.equal(output[0].binary.data.data, "cGRm");
      else assert.deepEqual(output[0].json, { ok: true });
      if (["sendChannelFile", "uploadHeader", "upload"].includes(operation)) {
        assert.equal(request.body.file_base64, "cGRm");
        assert.equal(request.body.file_type, "application/pdf");
        assert.equal(request.body.file_name, "sample.pdf");
      }
      if (["sendRead", "sendTyping", "forwardEmail"].includes(operation))
        assert.equal(request.body.to, input.to);
      if (operation === "sendFlow")
        assert.deepEqual(request.body.flow_action_payload, { screen: "START" });
      if (operation === "createFlow")
        assert.deepEqual(request.body.categories, ["SURVEY", "OTHER"]);
      if (operation === "updateConsent")
        assert.deepEqual(request.body, {
          from: input.account,
          auto_opt_in_enabled: false,
        });
      if (operation === "updateDefaultRouting") {
        assert.equal(request.qs, undefined);
        assert.deepEqual(request.body, { owner_admin_fallback: false });
      }
      if (operation === "updateRouting") {
        assert.deepEqual(request.qs, { phone_id: "phone1", channel: "phone" });
        assert.deepEqual(request.body, { strategy: "round_robin" });
      }
      if (operation === "startHumanCall") {
        assert.equal(request.body.from, "+" + input.from);
        assert.equal(request.body.to, "+" + input.to);
        assert.equal(request.body.endpoint_id, "endpoint1");
      }
      if (
        ["requestPermission", "controlCall", "startHumanCall"].includes(
          operation,
        )
      )
        assert.equal(request.headers["Idempotency-Key"], input.idempotencyKey);
      if (resource === "onboarding") {
        assert.equal(request.body.expires_in_seconds, 600);
        assert.deepEqual(request.body.metadata, { example: true });
      }
      if (operation === "connectMailbox")
        assert.deepEqual(request.body.imap, {
          host: input.imapHost,
          password: input.imapPassword,
        });
      if (operation === "waitForMessage") assert.equal(request.timeout, 75000);
    });
  }
}

test("public inventory covers every operation once or through a tested variant", () => {
  assert.equal(new Set(inventory.map((row) => row[0])).size, 104);
  assert.equal(
    inventory.filter((row) => row[2] === "Canonical alias").length,
    4,
  );
  assert.deepEqual(
    inventory
      .filter((row) => row[2].startsWith("Excluded"))
      .map((row) => row[0])
      .sort(),
    ["DELETE /v1/senders/:accountId", "POST /v1/telecom/numbers/orders"],
  );
  const catalog = new Set();
  for (const node of [org, session]) {
    const props = node.description.properties;
    for (const { value: resource } of props.find((p) => p.name === "resource")
      .options) {
      const choices = props.filter(
        (p) =>
          p.name === "operation" &&
          p.displayOptions.show.resource.includes(resource),
      );
      assert.equal(choices.length, 1);
      for (const { value, action } of choices[0].options) {
        const id = resource + "." + value;
        assert.ok(action && !catalog.has(id), id);
        catalog.add(id);
        const names = props
          .filter(
            (p) =>
              p.displayOptions?.show?.resource?.includes(resource) &&
              p.displayOptions.show.operation?.includes(value),
          )
          .map((p) => p.name);
        assert.equal(names.length, new Set(names).size, id);
        if (["email.forwardEmail", "template.list"].includes(id))
          assert.ok(names.includes(resource === "email" ? "to" : "from"));
      }
    }
  }
  assert.deepEqual(catalog, tested);
  assert.ok(
    !session.description.usableAsTool && !session.description.credentials,
  );
});

test("visitor credentials stay per item and cannot be replaced by an API key", async () => {
  const first = { ...input, resource: "visitor", operation: "chatState" };
  const { requests, output } = await run(
    [
      first,
      { ...first, accessToken: "wrong" },
      { ...first, accessToken: "eh_chat_session_second" },
    ],
    { fail: true },
  );
  assert.deepEqual(
    requests.map((r) => r.headers.Authorization),
    ["Bearer eh_chat_session_example", "Bearer eh_chat_session_second"],
  );
  assert.match(output[1].json.error, /visitor access token/);
  assert.deepEqual(
    output.map((item) => item.pairedItem.item),
    [0, 1, 2],
  );
});
test("visitor failures retain normalized codes without tokens or raw transport errors", async () => {
  const row = { ...input, resource: "visitor", operation: "listChats" };
  for (const error of [
    {
      response: {
        status: 401,
        data: {
          error: "invalid_live_chat_session",
          request_id: "test1",
          detail: input.accessToken,
        },
      },
    },
    new Error(input.accessToken),
  ]) {
    const { output } = await run(row, {
      fail: true,
      handler: () => {
        throw error;
      },
    });
    assert.ok(!JSON.stringify(output).includes(input.accessToken));
    if (error.response)
      assert.equal(output[0].json.error_code, "invalid_live_chat_session");
  }
});
test("operation options are allowlisted and scoped", async () => {
  const {
    requests: [request],
  } = await run({
    ...input,
    resource: "webhook",
    operation: "createWebhook",
    scopeType: "phone",
    createWebhookOptions: {
      from: "sender1",
      tenantId: "ignored",
      url: "ignored",
    },
  });
  assert.deepEqual(request.body.scope, { type: "phone", from: "sender1" });
  assert.equal(request.body.url, input.url);
  assert.deepEqual(request.body.events, ["message.*", "status.*"]);
  assert.ok(!("tenant_id" in request.body));
});
test("pagination and alternate selectors use query parameters", async () => {
  const {
    requests: [request],
  } = await run({
    ...input,
    resource: "conversation",
    operation: "getMessages",
    getMessagesOptions: {
      threadId: "thread1",
      limit: 2,
      before: "2026-01-01T00:00:00Z",
    },
  });
  assert.deepEqual(request.qs, {
    from: input.from,
    thread_id: "thread1",
    limit: 2,
    before: "2026-01-01T00:00:00Z",
  });
  const {
    requests: [flow],
  } = await run({
    ...input,
    resource: "flow",
    operation: "deleteFlow",
    selector: "waba_id",
  });
  assert.deepEqual(flow.qs, { waba_id: input.account });
});
test("WhatsApp SDP offer, immediate sends and retries", async () => {
  const {
    requests: [call],
  } = await run({
    ...input,
    resource: "voiceCall",
    operation: "startHumanCall",
    channel: "whatsapp",
    startHumanCallOptions: { sdp: "offer" },
  });
  assert.deepEqual(call.body.session, { sdp_type: "offer", sdp: "offer" });
  const {
    requests: [send],
  } = await run({
    ...input,
    resource: "message",
    operation: "sendMedia",
    mediaType: "file",
    options: { idempotencyKey: "unique" },
  });
  assert.equal(send.headers["Idempotency-Key"], "unique");
  assert.equal(send.body.type, "document");
});
for (const [resource, operation, overrides] of [
  ["account", "disconnect", {}],
  ["telecom", "buyNumber", {}],
  ["hosted", "getSession", { token: "../me" }],
  ["voiceCall", "controlCall", { action: "../hangup" }],
  ["voiceCall", "controlCall", { action: "accept", controlCallOptions: {} }],
  ["webhook", "deleteWebhook", { hookId: ".." }],
  ["webhook", "createWebhook", { scopeType: "phone" }],
  ["consent", "updateConsent", { selector: "tenant_id" }],
  ["consent", "updateConsent", { updateConsentOptions: { copy: "invalid" } }],
  [
    "conversation",
    "waitForMessage",
    { waitForMessageOptions: { after: "date", afterId: "msg" } },
  ],
  ["conversation", "getMessages", { getMessagesOptions: { limit: 101 } }],
  ["visitor", "actOnChat", { action: "edit" }],
  ["visitor", "chatState", { chatStateOptions: { conversationId: "../" } }],
]) {
  test(
    "reject invalid " + resource + "." + operation + " before HTTP",
    async () => {
      const { requests, output } = await run(
        { ...input, resource, operation, ...overrides },
        { fail: true },
      );
      assert.equal(requests.length, 0);
      assert.ok(output[0].json.error);
    },
  );
}

test("new sender choices respect the channel capability", async () => {
  async function choices(resource, operation) {
    return (
      await org.methods.loadOptions.getSenders.call({
        getCurrentNodeParameter: (name) => ({ resource, operation })[name],
        helpers: {
          httpRequestWithAuthentication: async () => ({
            senders: ["sms", "live_chat"].map((provider) => ({
              provider,
              account_id: provider,
            })),
          }),
        },
      })
    ).map((item) => item.value);
  }
  assert.deepEqual(await choices("message", "sendMedia"), ["sms", "live_chat"]);
  assert.deepEqual(await choices("message", "sendQuickReplies"), []);
  assert.deepEqual(await choices("messageControl", "sendRead"), ["live_chat"]);
});
test("a scheduled humanized send cannot silently send immediately", async () => {
  const { requests, output } = await run(
    {
      ...input,
      resource: "message",
      operation: "sendText",
      humanizedDelivery: "humanized",
      options: { at: "2026-12-31T12:00:00Z" },
    },
    { fail: true },
  );
  assert.equal(requests.length, 0);
  assert.match(output[0].json.error, /standard delivery/);
});
test("use a saved typing options collection and enforce the required receipt ID", async () => {
  const { requests, output } = await run(
    [
      {
        resource: "messageControl",
        operation: "sendTyping",
        from: "sender",
        to: "user",
        messageControlAdditionalOptions: { messageId: "saved" },
      },
      {
        resource: "messageControl",
        operation: "sendTyping",
        from: "sender",
        to: "user",
      },
    ],
    { fail: true },
  );
  assert.equal(requests.length, 1);
  assert.equal(requests[0].body.message_id, "saved");
  assert.match(output[1].json.error, /Inbound Message ID/);
});

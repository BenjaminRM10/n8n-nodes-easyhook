import assert from "node:assert/strict";
import test from "node:test";
import { buildApp } from "../easyhook/dist/app.js";
import { Easyhook } from "./dist/nodes/Easyhook/Easyhook.node.js";
import { EasyhookSession } from "./dist/nodes/Easyhook/EasyhookSession.node.js";

test("compiled nodes use the local Fastify API with synthetic tenant data", async (t) => {
  const pdf = Buffer.from("%PDF-1.4\n% local fixture\n%%EOF\n");
  const tenantId = "demo";
  const contact = "12025550123";
  const phone = {
    phoneId: "ph-1",
    wabaId: "biz-1",
    displayPhone: "12025550100",
    metaPhoneNumberId: "12025550100",
  };
  const asset = {
    id: "attachment-1",
    sizeBytes: pdf.length,
    originalFileName: "test.pdf",
    mimeType: "application/pdf",
  };
  const hook = {
    id: "hook-1",
    tenantId,
    status: "active",
    providers: ["whatsapp"],
    events: ["message.text"],
    scopeType: "tenant",
    authType: "hmac",
  };
  const ops = [];
  const getHook = async (tenant, id) =>
    tenant === tenantId && id === hook.id ? hook : null;
  const app = await buildApp({
    metaWebhookVerifyToken: "synthetic",
    phoneStatusSyncIntervalMs: 0,
    easyhookApiUrl: "https://api.easyhook.dev",
    apiKeyStore: {
      authenticateApiKey: async (key) =>
        key === "synthetic-local"
          ? {
              keyId: "k",
              tenantId,
              explicitScopes: true,
              scopes: [
                "messages:read",
                "media:read",
                "webhooks:read",
                "webhooks:write",
                "templates:read",
              ],
            }
          : null,
    },
    walletStore: {
      chargeApiOperation: async (input) => {
        assert.equal(input.tenantId, tenantId);
        ops.push(input.op);
        return { ok: true };
      },
    },
    whatsappPhoneCredentialStore: {
      getPhoneCredential: async () => null,
      getPhoneCredentialByNumber: async (tenant, number) =>
        tenant === tenantId && number === phone.displayPhone ? phone : null,
      listWebhookScopeOptions: async (tenant) =>
        tenant === tenantId ? [phone] : [],
    },
    templateStore: {
      getWabaCredential: async (tenant, id) =>
        tenant === tenantId && id === phone.wabaId
          ? { wabaId: id, metaWabaId: "biz-meta" }
          : null,
      listTemplates: async () => [
        {
          id: "local",
          name: "pedido",
          lang: "es_MX",
          status: "APPROVED",
          components: [{ type: "BODY", text: "Demo" }],
          data: { parameter_format: "NAMED" },
        },
      ],
    },
    conversationStore: {
      listPhoneEvents: async (input) => {
        assert.equal(input.phoneId, phone.phoneId);
        assert.equal(input.tenantId, tenantId);
        return [
          {
            id: "event-1",
            providerId: "wamid.local",
            kind: "message.document",
            receivedAt: "2026-12-01T00:00:00Z",
            data: {
              from: contact,
              profileName: "Ada",
              media: { asset_id: asset.id, mimeType: asset.mimeType },
            },
          },
        ];
      },
    },
    mediaAssetStore: {
      getMediaAsset: async (tenant, id) =>
        tenant === tenantId && id === asset.id ? asset : null,
      downloadMediaAsset: async (tenant, id) =>
        tenant === tenantId && id === asset.id ? { asset, bytes: pdf } : null,
      recordMediaAccess: async ({ tenantId: tenant, bytesServed }) => {
        assert.equal(tenant, tenantId);
        assert.equal(bytesServed, pdf.length);
      },
    },
    customerWebhookDeliveryStore: {
      listTenantHooks: async (tenant) => (tenant === tenantId ? [hook] : []),
      getTenantHook: getHook,
      pauseHook: async (tenant, id) => {
        if (!(await getHook(tenant, id))) return false;
        hook.status = "paused";
        return true;
      },
      resumeHook: async (tenant, id) => {
        if (!(await getHook(tenant, id))) return null;
        hook.status = "active";
        return hook;
      },
    },
  });
  t.after(() => app.close());
  async function inject(options, authenticated) {
    const url = new URL(options.url);
    assert.equal(url.origin, "https://api.easyhook.dev");
    assert.equal(
      authenticated,
      !url.pathname.startsWith("/v1/live-chat/sessions"),
    );
    const response = await app.inject({
      method: options.method,
      url: url.pathname,
      query: options.qs,
      payload: options.body,
      headers: {
        ...options.headers,
        ...(authenticated ? { authorization: "Bearer synthetic-local" } : {}),
      },
    });
    if (response.statusCode >= 400)
      throw {
        response: { status: response.statusCode, data: response.json() },
      };
    return options.encoding === "arraybuffer"
      ? response.rawPayload
      : response.json();
  }
  async function step(resource, operation, params = {}) {
    const values = { resource, operation, ...params };
    const node =
      resource === "visitor" ? new EasyhookSession() : new Easyhook();
    const [[result]] = await node.execute.call({
      getNode: () => ({
        name: "example",
        type: "easyhook",
        parameters: values,
      }),
      getNodeParameter: (name, i, fallback) => values[name] ?? fallback,
      getInputData: () => [{ json: {} }],
      continueOnFail: () => true,
      helpers: {
        httpRequestWithAuthentication: (credential, options) => {
          assert.equal(credential, "easyhookApi");
          return inject(options, true);
        },
        httpRequest: (options) => inject(options, false),
        prepareBinaryData: async (buffer) => ({
          data: buffer.toString("base64"),
          mimeType: "application/pdf",
        }),
      },
    });
    return result.binary ?? result.json;
  }
  assert.equal((await step("account", "getAccount")).tenant_id, tenantId);
  const { account_id: from } = (await step("account", "listSenders"))
    .senders[0];
  const row = (await step("conversation", "listConversations", { from }))
    .conversations[0];
  const message = (
    await step("conversation", "getMessages", { from, contact: row.contact.id })
  ).messages[0];
  const binary = await step("media", "download", {
    mediaDownloadUrl: message.media.download_url,
  });
  assert.deepEqual(Buffer.from(binary.data.data, "base64"), pdf);
  const hookId = (await step("webhook", "listWebhooks")).webhooks[0].id;
  assert.equal(
    (await step("webhook", "pauseWebhook", { hookId })).webhook.status,
    "paused",
  );
  assert.equal(
    (await step("webhook", "resumeWebhook", { hookId })).webhook.status,
    "active",
  );
  assert.equal(
    (await step("webhook", "pauseWebhook", { hookId: "foreign" })).error_code,
    "webhook_not_found",
  );
  assert.equal(
    (
      await step("visitor", "startSession", {
        origin: "https://example.org",
        publicKey: "eh_chat_pk_invalid",
      })
    ).error_code,
    "invalid_live_chat_bootstrap",
  );
  assert.deepEqual(ops, [
    "conversation.list",
    "conversation.messages.list",
    "media.download",
  ]);
});

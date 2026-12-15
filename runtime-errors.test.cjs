const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Easyhook } = require('./dist/nodes/Easyhook/Easyhook.node.js');

const node = { name: 'Easyhook', type: 'n8n-nodes-easyhook.easyhook', typeVersion: 1, position: [0, 0], parameters: {} };
const body = { error: 'telecom_destination_not_available', request_id: 'qa-request-1', retryable: false, delivery_state: 'not_sent' };
function execute(failure, continueOnFail = true) {
  return new Easyhook().execute.call({
    getNode: () => node,
    getInputData: () => [{ json: {} }],
    getNodeParameter: (key, _index, fallback) => ({ resource: 'voiceCall', operation: 'getCall', callId: 'qa-call' })[key] ?? fallback,
    continueOnFail: () => continueOnFail,
    helpers: { httpRequestWithAuthentication: async () => { throw failure; } },
  });
}

for (const [shape, failure] of Object.entries({
  body: { statusCode: 409, response: { body } },
  axios: { response: { status: 409, data: body } },
  json: { statusCode: 409, response: { body: JSON.stringify(body) } },
  reason: { reason: { statusCode: 409, error: body } },
})) {
  test(`preserves normalized diagnostics from ${shape} in continue-on-fail output`, async () => {
    const [[result]] = await execute(failure);
    assert.deepEqual(result, { json: {
      error: 'telecom_destination_not_available · request_id: qa-request-1',
      error_code: body.error, request_id: body.request_id,
      retryable: false, delivery_state: 'not_sent', http_status: 409,
    }, pairedItem: { item: 0 } });
  });
}

test('stopped execution preserves the code and request ID instead of a generic HTTP message', async () => {
  await assert.rejects(execute({ statusCode: 409, response: { body } }, false), (error) => {
    assert.match(error.message, /telecom_destination_not_available.*qa-request-1/);
    assert.equal(error.httpCode, '409');
    return true;
  });
});

test('never copies HTTP credentials or arbitrary response fields into diagnostic output', async () => {
  const [[result]] = await execute({
    statusCode: 409, config: { headers: { Authorization: 'secret-test-key' } },
    response: { body: { ...body, provider_token: 'private-token', message: 'private response content' } },
  });
  assert.doesNotMatch(JSON.stringify(result), /secret-test-key|private-token|private response content|Authorization/);
});

test('non-JSON transport errors remain errors', async () => {
  const [[result]] = await execute(new Error('Connection failed'));
  assert.equal(typeof result.json.error, 'string');
  assert.equal(result.json.error_code, undefined);
});

test('sender restrictions explain the fix and retain safe diagnostics on JSON and binary routes', async () => {
  const denied = { ...body, error: 'sender_not_allowed' };
  for (const data of [denied, Buffer.from(JSON.stringify(denied))]) {
    const failure = { response: { status: 403, data } };
    const [[{ json }]] = await execute(failure);
    assert.match(json.error, /sender_not_allowed.*allowed sender.*qa-request-1/);
    assert.equal(json.error_code, denied.error);
    assert.equal(json.http_status, 403);
    assert.equal(json.retryable, false);
    await assert.rejects(execute(failure, false), /sender_not_allowed.*allowed sender/);
  }
});

test('trigger cannot widen a denied scope or remove the previous subscription', async () => {
  const { EasyhookTrigger } = require('./dist/nodes/EasyhookTrigger/EasyhookTrigger.node.js');
  for (const types of [[], [{ value: 'organization' }], [{ value: 'phone' }]]) {
    const requests = [];
    await assert.rejects(new EasyhookTrigger().webhookMethods.default.create.call({
      getNode: () => node, getNodeWebhookUrl: () => 'https://example.org/hook',
      getWorkflow: () => ({}), getWorkflowStaticData: () => ({}),
      getNodeParameter: key => ({ providers: 'whatsapp', scopeType: 'phone', scopeFrom: 'blocked', events: ['*'] })[key],
      helpers: { httpRequestWithAuthentication: async (_, request) => {
        requests.push([request.method, new URL(request.url).pathname]);
        return { scope_types: types, scope_identifiers: [], events: [{ value: '*' }] };
      } },
    }), /sender_not_allowed/);
    assert.deepEqual(requests, [['GET', '/v1/webhooks/options']]);
  }
});

test('reads optional fields from Additional Options collections and keeps legacy top-level fallback', async () => {
  const sent = [];
  const run = (params, legacy = {}) => new Easyhook().execute.call({
    getNode: () => ({ ...node, parameters: legacy }),
    getInputData: () => [{ json: {} }],
    getNodeParameter: (key, _index, fallback) => (key in params ? params[key] : fallback),
    continueOnFail: () => false,
    helpers: {
      httpRequestWithAuthentication: async (_cred, opts) => {
        sent.push({ method: opts.method, url: new URL(opts.url).pathname, body: opts.body });
        return { ok: true };
      },
    },
  });

  await run({
    resource: 'message', operation: 'sendText', from: '5215550000', to: '5215551111', body: 'Hola',
    humanizedDelivery: 'standard',
    options: { at: '2026-12-20T10:00:00-06:00', messageChannel: 'whatsapp', clientReference: 'ref-1' },
  });
  await run(
    { resource: 'voiceCall', operation: 'startAiCall', from: '+15550000', to: '+15551111', maxDurationSeconds: 120, voiceCallIdempotencyKey: 'k1', voiceCallAdditionalOptions: { contextFields: { field: [{ key: 'patient', value: 'Ana' }] } } },
  );
  await run(
    { resource: 'voiceCall', operation: 'startAiCall', from: '+15550000', to: '+15551111', maxDurationSeconds: 120, voiceCallIdempotencyKey: 'k2', voiceCallAdditionalOptions: {} },
    { voiceCallContext: '{"legacy":true}' },
  );

  assert.deepEqual(sent[0], {
    method: 'POST', url: '/v1/messages/text',
    body: { from: '5215550000', to: '5215551111', body: 'Hola', at: '2026-12-20T10:00:00-06:00', client_reference: 'ref-1', channel: 'whatsapp' },
  });
  assert.deepEqual(sent[1].body.context, { patient: 'Ana' });
  assert.deepEqual(sent[2].body.context, { legacy: true });
});

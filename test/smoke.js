// Runs the node's execute() against a fake n8n context and checks the tool calls it makes.
const assert = require('node:assert')
const { Cadenzova } = require('../dist/nodes/Cadenzova/Cadenzova.node.js')

async function run(params) {
  const calls = []
  const ctx = {
    getInputData: () => [{ json: {} }],
    getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
    getCredentials: async () => ({ apiKey: 'cdz_sk_x', baseUrl: 'https://mcp.example/' }),
    getNode: () => ({ name: 'Cadenzova', type: 'cadenzova' }),
    continueOnFail: () => false,
    helpers: {
      httpRequestWithAuthentication: async function (cred, opts) { calls.push({ cred, ...opts }); return { ok: true } },
      assertBinaryData: () => ({ fileName: 'a.png' }),
      getBinaryDataBuffer: async () => Buffer.from('img'),
    },
  }
  const out = await new Cadenzova().execute.call(ctx)
  return { calls, out }
}

;(async () => {
  let r = await run({ resource: 'post', operation: 'create', brandId: 'b1', platforms: ['instagram', 'x'], caption: 'Hi',
    when: 'schedule', scheduledAt: '2026-12-01T09:30:00Z',
    postFields: { image_asset_ids: 'a1, a2', captions: '{"x":"short"}', pinterest_board: 'Tips', idempotency_key: 'key_12345' } })
  let c = r.calls[0]
  assert.equal(c.url, 'https://mcp.example/v1/tools/create_post')
  assert.equal(c.cred, 'cadenzovaApi')
  assert.deepEqual(c.body.post.image_asset_ids, ['a1', 'a2'])
  assert.deepEqual(c.body.post.captions, { x: 'short' })
  assert.equal(c.body.post.scheduled_at, '2026-12-01T09:30:00.000Z')
  assert.equal(c.body.post.pinterest.board, 'Tips')
  assert.equal(c.body.when, 'schedule')
  assert.equal(c.body.brand_id, 'b1')
  assert.equal(c.body.idempotency_key, 'key_12345')

  r = await run({ resource: 'post', operation: 'move', brandId: 'b1', postId: 'p1', newTime: '2026-12-02T10:00:00Z' })
  assert.equal(r.calls[0].url.endsWith('/move_post'), true)
  assert.equal(r.calls[0].body.brand_id, undefined, 'post-id operations carry no brand')

  r = await run({ resource: 'brand', operation: 'list' })
  assert.deepEqual(r.calls[0].body, {})

  r = await run({ resource: 'media', operation: 'upload', brandId: '', binaryProperty: 'data' })
  assert.equal(r.calls[0].body.data_base64, Buffer.from('img').toString('base64'))
  assert.equal(r.calls[0].body.brand_id, undefined, 'empty brand is left out')

  r = await run({ resource: 'analytics', operation: 'performance', days: 200 })
  assert.equal(r.calls[0].body.days, 90)

  r = await run({ resource: 'tool', operation: 'run', toolName: 'create_campaign', toolArgs: '{"name":"Black Friday"}' })
  assert.equal(r.calls[0].url.endsWith('/create_campaign'), true)
  assert.equal(r.calls[0].body.name, 'Black Friday')
  console.log('smoke ok')
})().catch((e) => { console.error(e); process.exit(1) })

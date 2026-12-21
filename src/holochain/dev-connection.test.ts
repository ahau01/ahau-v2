import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer, type Socket } from 'node:net'
import { AdminWebsocket, CellType, type CellId } from '@holochain/client'

import { createDevAppConnection, DEV_ZOME_FUNCTIONS, devConnectionResponse, issueDevConnection } from './dev-connection.js'

/**
 * The dev profile client when it can't get connected. No conductor needed:
 * either nothing listens on the admin port, or the dev server's answer is stubbed.
 */

test('dev connection: when the conductor is not running, the client reports failed, not a hang', async () => {
  const connection = createDevAppConnection({
    url: new URL('ws://127.0.0.1:1'),
    fetchConnection: async () => { throw new Error('connect ECONNREFUSED 127.0.0.1:4444') }
  })

  const readiness = await connection.waitUntilReady()

  assert.equal(readiness.status, 'failed')
})

test('dev connection: a dev app port that accepts but never answers fails in seconds, not the launcher\'s 30', async () => {
  // Accepts TCP connections and then says nothing, so the WebSocket upgrade never completes.
  const sockets: Socket[] = []
  const silent = createServer(socket => { sockets.push(socket) })
  await new Promise<void>(resolve => silent.listen(0, '127.0.0.1', resolve))
  const address = silent.address()
  if (address === null || typeof address === 'string') throw new Error('no TCP port')

  const connection = createDevAppConnection({
    url: new URL(`ws://127.0.0.1:${address.port}`),
    origin: 'ahau-test',
    fetchConnection: async () => ({
      appToken: [1, 2, 3],
      cellId: [new Array(39).fill(0), new Array(39).fill(0)],
      signing: { capSecret: [], privateKey: [], publicKey: [], signingKey: [] }
    })
  })

  try {
    // Well past dev's 3s, well short of the launcher's 30s.
    const outcome = await Promise.race([
      connection.waitUntilReady(),
      new Promise<'still waiting'>(resolve => setTimeout(() => resolve('still waiting'), 8000).unref())
    ])
    if (outcome === 'still waiting') assert.fail('the dev client was still waiting after 8s')
    assert.equal(outcome.status, 'failed')
  } finally {
    for (const socket of sockets) socket.destroy()
    await new Promise(resolve => silent.close(resolve))
  }
})

test('dev connection: the dev server answers 503 when nothing is on the admin port', async () => {
  const response = await devConnectionResponse({ adminUrl: new URL('ws://127.0.0.1:1'), adminOrigin: 'ahau-test' })

  assert.equal(response.status, 503)
})

/** What the page shows for a dev server answer, using the real page-side fetch. */
async function reasonFor (answer: () => Promise<Response>): Promise<string> {
  const realFetch = globalThis.fetch
  globalThis.fetch = answer
  try {
    const readiness = await createDevAppConnection().waitUntilReady()
    assert.equal(readiness.status, 'failed')
    return readiness.status === 'failed' ? readiness.reason : ''
  } finally {
    globalThis.fetch = realFetch
  }
}

test('dev connection: the failure message says what actually went wrong', async () => {
  const down = await reasonFor(async () => new Response('could not connect', { status: 503 }))
  assert.match(down, /Holochain isn't running/)

  const broken = await reasonFor(async () => new Response('The ahau app has no ahau cell', { status: 500 }))
  assert.doesNotMatch(broken, /isn't running/)
  assert.match(broken, /Holochain is running.*no ahau cell/)

  const noRoute = await reasonFor(async () => new Response('Not Found', { status: 404 }))
  assert.match(noRoute, /no dev server/)

  const noServer = await reasonFor(async () => { throw new TypeError('fetch failed') })
  assert.match(noServer, /Couldn't reach the dev server/)
})

test('dev connection grants exactly the functions owned by both feature clients', () => {
  assert.deepEqual(DEV_ZOME_FUNCTIONS, [
    ['profiles', 'get_my_profile'],
    ['profiles', 'create_my_profile'],
    ['profiles', 'update_my_profile'],
    ['whakapapa', 'get_whakapapa'],
    ['whakapapa', 'add_relative']
  ])
})

test('dev connection sends only the combined feature function allowlist to the conductor', async t => {
  const cellId: CellId = [new Uint8Array(39), new Uint8Array(39)]
  let grant: unknown
  const admin = {
    listApps: async () => [{
      installed_app_id: 'ahau',
      cell_info: { ahau: [{ type: CellType.Provisioned, value: { cell_id: cellId } }] }
    }],
    issueAppAuthenticationToken: async () => ({ token: new Uint8Array([1, 2, 3]) }),
    grantSigningKey: async (_cell: CellId, requested: unknown) => {
      grant = requested
      return new Uint8Array([4, 5, 6])
    },
    client: { close: async () => {} }
  } as unknown as AdminWebsocket
  t.mock.method(AdminWebsocket, 'connect', async () => admin)

  await issueDevConnection({ adminUrl: new URL('ws://127.0.0.1:1'), adminOrigin: 'ahau-test' })

  assert.deepEqual(grant, { type: 'listed', value: DEV_ZOME_FUNCTIONS })
})

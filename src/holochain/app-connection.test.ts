import test from 'node:test'
import assert from 'node:assert/strict'
import { AppWebsocket } from '@holochain/client'

import { createAppConnection } from './app-connection.js'
import { createProfileClient } from '../profile/client.js'
import { createWhakapapaClient } from '../whakapapa/client.js'

test('profile and whakapapa clients share one app websocket, including concurrent readiness', async t => {
  const websocket = {
    appInfo: async () => ({ status: { type: 'enabled' } }),
    client: { close: async () => {} },
    callZome: async () => null
  } as unknown as AppWebsocket
  let connects = 0
  t.mock.method(AppWebsocket, 'connect', async () => {
    connects += 1
    await Promise.resolve()
    return websocket
  })

  const connection = createAppConnection()
  const profile = createProfileClient(connection)
  const whakapapa = createWhakapapaClient(connection)
  const ready = await Promise.all([profile.waitUntilReady(), whakapapa.waitUntilReady()])

  assert.deepEqual(ready, [{ status: 'ready' }, { status: 'ready' }])
  assert.equal(connects, 1)
  await connection.close()
})

test('feature clients cannot call a zome before the shared connection is ready', async () => {
  const connection = createAppConnection()
  const profile = createProfileClient(connection)
  await assert.rejects(profile.getMyProfile(), { message: 'Not connected to Holochain: call waitUntilReady first' })
  await connection.close()
})

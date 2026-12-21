import test from 'node:test'
import assert from 'node:assert/strict'

import { createWhakapapaClient, WHAKAPAPA_FUNCTIONS, WHAKAPAPA_NEEDS_PROFILE } from './client.js'
import type { AppConnection, ZomeCall } from '../holochain/app-connection.js'

test('whakapapa feature client calls only its zome and returns the saved account', async () => {
  const saved = { relatives: [], relationships: [] }
  const calls: ZomeCall[] = []
  const connection: AppConnection = {
    waitUntilReady: async () => ({ status: 'ready' }),
    async callZome<T> (call: ZomeCall) { calls.push(call); return saved as T },
    close: async () => {}
  }
  const client = createWhakapapaClient(connection)

  assert.deepEqual(await client.waitUntilReady(), { status: 'ready' })
  assert.deepEqual(await client.addRelative({ name: 'Mere', direction: 'Parent', of: 'Me' }), {
    status: 'added', whakapapa: saved
  })
  assert.deepEqual(await client.getWhakapapa(), saved)
  assert.deepEqual(calls.map(({ zome_name, fn_name }) => [zome_name, fn_name]), [
    ['whakapapa', 'add_relative'], ['whakapapa', 'get_whakapapa']
  ])
})

test('client reports the shared profile-required refusal as a plain reason', async () => {
  const connection: AppConnection = {
    waitUntilReady: async () => ({ status: 'ready' }),
    async callZome<T> () { throw new Error(`Validation failed while committing: ${WHAKAPAPA_NEEDS_PROFILE}`) },
    close: async () => {}
  }
  const client = createWhakapapaClient(connection)
  await client.waitUntilReady()
  assert.deepEqual(await client.addRelative({ name: 'Mere', direction: 'Parent', of: 'Me' }), {
    status: 'failed', reason: WHAKAPAPA_NEEDS_PROFILE
  })
})

test('the dev signing grant lists exactly the whakapapa functions the client calls', () => {
  assert.deepEqual(WHAKAPAPA_FUNCTIONS, ['get_whakapapa', 'add_relative'])
})

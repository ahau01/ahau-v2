import test from 'node:test'
import assert from 'node:assert/strict'

import { completeProfile, createProfileClient, PROFILE_FUNCTIONS } from './client.js'
import type { AppConnection, ZomeCall } from '../holochain/app-connection.js'

test('profile feature client calls only its zome and maps update results', async () => {
  const saved = completeProfile({ name: 'Mere Rangi' })
  const calls: ZomeCall[] = []
  const connection: AppConnection = {
    waitUntilReady: async () => ({ status: 'ready' }),
    async callZome<T> (call: ZomeCall) { calls.push(call); return saved as T },
    close: async () => {}
  }
  const client = createProfileClient(connection)

  await client.waitUntilReady()
  assert.deepEqual(await client.updateMyProfile({ name: 'Mere Rangi' }), {
    status: 'updated',
    profile: saved
  })
  assert.deepEqual(calls, [{
    role_name: 'ahau', zome_name: 'profiles', fn_name: 'update_my_profile', payload: { name: 'Mere Rangi' }
  }])
})

test('the dev signing grant lists exactly the profile functions the client calls', () => {
  assert.deepEqual(PROFILE_FUNCTIONS, ['get_my_profile', 'create_my_profile', 'update_my_profile'])
})

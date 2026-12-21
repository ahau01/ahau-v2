/** The private whakapapa client. App code reaches Holochain only here. */

import type { ActionHash } from '@holochain/client'
import type { AppConnection } from '../holochain/app-connection.js'

export type PersonRef = 'Me' | { Relative: ActionHash }
export type Direction = 'Parent' | 'Child'

export interface Relationship {
  parent: PersonRef
  child: PersonRef
}

export interface NamedRelative {
  action: ActionHash
  name: string
}

export interface Whakapapa {
  relatives: NamedRelative[]
  relationships: Relationship[]
}

export interface AddRelativeInput {
  name: string
  direction: Direction
  of: PersonRef
}

export type WhakapapaFailure = { status: 'failed', reason: string }
export type AddRelativeResult = { status: 'added', whakapapa: Whakapapa } | WhakapapaFailure

export interface WhakapapaClient {
  waitUntilReady (): Promise<{ status: 'ready' } | WhakapapaFailure>
  getWhakapapa (): Promise<Whakapapa>
  addRelative (input: AddRelativeInput): Promise<AddRelativeResult>
}

export const ROLE = 'ahau'
export const ZOME = 'whakapapa'
/** Must match `WHAKAPAPA_NEEDS_PROFILE` in the integrity zome. */
export const WHAKAPAPA_NEEDS_PROFILE = 'Whakapapa needs a profile first'
export const WHAKAPAPA_FUNCTIONS = ['get_whakapapa', 'add_relative'] as const
type WhakapapaFunction = typeof WHAKAPAPA_FUNCTIONS[number]
export function createWhakapapaClient (connection: AppConnection): WhakapapaClient {
  async function call<T> (fnName: WhakapapaFunction, payload: unknown): Promise<T> {
    return await connection.callZome<T>({ role_name: ROLE, zome_name: ZOME, fn_name: fnName, payload })
  }

  return {
    async waitUntilReady () { return await connection.waitUntilReady() },

    async getWhakapapa () {
      return await call<Whakapapa>('get_whakapapa', null)
    },

    async addRelative (input) {
      try {
        return { status: 'added', whakapapa: await call<Whakapapa>('add_relative', input) }
      } catch (error) {
        return { status: 'failed', reason: plainReason(error) }
      }
    }
  }
}

function plainReason (error: unknown): string {
  const message = errorMessage(error)
  return /Validation failed while committing: (.*)$/s.exec(message)?.[1] ?? message
}

function errorMessage (error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** The one authenticated websocket shared by the app's feature clients. */

import { AppWebsocket, type AppAuthenticationToken } from '@holochain/client'

export interface AppConnectionOptions {
  url?: URL
  appToken?: AppAuthenticationToken
  origin?: string
  timeoutMs?: number
}

export type AppReadiness = { status: 'ready' } | { status: 'failed', reason: string }

export interface ZomeCall {
  role_name: string
  zome_name: string
  fn_name: string
  payload: unknown
}

export interface AppConnection {
  waitUntilReady (): Promise<AppReadiness>
  callZome<T> (call: ZomeCall): Promise<T>
  close (): Promise<void>
}

const DEFAULT_TIMEOUT_MS = 30_000
const RETRY_MS = 250

export function createAppConnection (options: AppConnectionOptions = {}): AppConnection {
  let websocket: AppWebsocket | undefined
  let opening: Promise<AppReadiness> | undefined

  async function connect (): Promise<AppReadiness> {
    const deadline = Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    while (true) {
      try {
        const attempt = AppWebsocket.connect({
          ...(options.url && { url: options.url }),
          ...(options.appToken && { token: options.appToken }),
          ...(options.origin && { wsClientOptions: { origin: options.origin } })
        })
        const connected = await beforeDeadline(attempt, deadline)
        if (connected === TIMED_OUT) {
          attempt.then(late => late.client.close(), () => {})
          return { status: 'failed', reason: 'Holochain did not answer before the timeout' }
        }
        const info = await connected.appInfo()
        if (info?.status.type !== 'enabled') {
          await connected.client.close()
          return { status: 'failed', reason: `The app is installed but ${info?.status.type ?? 'missing'}` }
        }
        websocket = connected
        return { status: 'ready' }
      } catch (error) {
        if (isInvalidToken(error)) {
          return { status: 'failed', reason: `Holochain rejected the app authentication token: ${errorMessage(error)}` }
        }
        if (Date.now() >= deadline) {
          return { status: 'failed', reason: `Holochain did not start: ${errorMessage(error)}` }
        }
      }
      await new Promise(resolve => setTimeout(resolve, RETRY_MS))
    }
  }

  return {
    async waitUntilReady () {
      if (websocket) return { status: 'ready' }
      opening ??= connect()
      const result = await opening
      if (result.status === 'failed') opening = undefined
      return result
    },

    async callZome<T> (call: ZomeCall): Promise<T> {
      if (!websocket) throw new Error('Not connected to Holochain: call waitUntilReady first')
      return await websocket.callZome(call) as T
    },

    async close () {
      await websocket?.client.close()
      websocket = undefined
      opening = undefined
    }
  }
}

const TIMED_OUT = Symbol('timed out')

async function beforeDeadline<T> (promise: Promise<T>, deadline: number): Promise<T | typeof TIMED_OUT> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<typeof TIMED_OUT>(resolve => {
    timer = setTimeout(() => resolve(TIMED_OUT), Math.max(0, deadline - Date.now()))
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}

function isInvalidToken (error: unknown): boolean {
  return error instanceof Error && error.name === 'InvalidTokenError'
}

function errorMessage (error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

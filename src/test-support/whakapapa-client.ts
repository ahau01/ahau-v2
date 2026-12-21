import type { AddRelativeInput, AddRelativeResult, Whakapapa, WhakapapaClient } from '../whakapapa/client.js'

const empty: Whakapapa = { relatives: [], relationships: [] }

/** Standard successful client behavior for app and page tests. */
export function stubWhakapapaClient (overrides: Partial<WhakapapaClient> = {}): WhakapapaClient {
  return {
    waitUntilReady: async () => ({ status: 'ready' }),
    getWhakapapa: async () => empty,
    addRelative: async (_input: AddRelativeInput): Promise<AddRelativeResult> => ({ status: 'added', whakapapa: empty }),
    ...overrides
  }
}

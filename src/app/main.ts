/// <reference types="vite/client" />
import { mount, unmount } from 'svelte'

// The old app bundled Roboto (typeface-roboto, now @fontsource/roboto).
import '@fontsource/roboto/300.css'
import '@fontsource/roboto/400.css'
import '@fontsource/roboto/500.css'
import '@fontsource/roboto/700.css'
import './tokens.css'
import App from './App.svelte'
import type { ProfileClient } from '../profile/client.js'
import { createAppConnection } from '../holochain/app-connection.js'
import { createDevAppConnection } from '../holochain/dev-connection.js'
import type { AppConnection } from '../holochain/app-connection.js'
import { createProfileClient } from '../profile/client.js'
import { createPretendProfileClient } from '../profile/pretend-client.js'
import { createWhakapapaClient } from '../whakapapa/client.js'

const target = document.getElementById('app')
if (!target) throw new Error('#app not found')

const connection = appConnection()
const client = profileClient(connection)
const whakapapaClient = createWhakapapaClient(connection)
const app = mount(App, { target, props: { client, whakapapaClient } })

// main.ts made the client, so main.ts closes it. Not the component: Svelte HMR
// can swap App without rerunning this file, which would hand the new
// component a closed client.
import.meta.hot?.dispose(() => {
  void unmount(app)
  void connection.close()
})

/**
 * In dev, the local conductor from `npm run conductor`, reached through the
 * dev server. `?pretend` runs without Holochain instead; `?pretend=fail-start`
 * or `?pretend=fail-save` demos the failure screens. Dev builds only: a
 * production build leaves the pretend client out entirely.
 */
function appConnection (): AppConnection {
  if (!import.meta.env.DEV) return createAppConnection()
  return createDevAppConnection()
}

function profileClient (connection: AppConnection): ProfileClient {
  const pretend = new URLSearchParams(location.search).get('pretend')
  if (import.meta.env.DEV && pretend !== null) {
    return createPretendProfileClient({
      storage: localStorage,
      latencyMs: 600,
      ...(pretend === 'fail-start' && { fail: 'start' as const }),
      ...(pretend === 'fail-save' && { fail: 'save' as const })
    })
  }
  return createProfileClient(connection)
}

export default app

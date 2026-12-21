# Proposal

## Why

Āhau now has two feature clients, profile and whakapapa, and each opened its own `AppWebsocket`. In development the app authentication token is single-use, so a second connection would either fail on the spent token or need its own token and signing setup. The profile dev connection also had to import the whakapapa function list to grant the dev signing key, which tied one feature to the other.

This change gives the app one shared connection before the whakapapa view is built on it. It is split out of `build-own-whakapapa-view` so it can be reviewed separately from that view, which is being reworked against the v1 reference.

## What Changes

- Add `src/holochain/app-connection.ts`: one authenticated `AppWebsocket` per app session. It owns readiness, the timeout, retries and closing, and exposes only `waitUntilReady`, `callZome` and `close`.
- Move dev connection setup (`src/profile/dev-connection.ts` → `src/holochain/dev-connection.ts`). It issues one app token, and grants the dev signing key exactly the listed profile and whakapapa functions.
- Build the profile and whakapapa clients from the shared connection. Each client keeps translating its own coordinator results, and their public APIs are unchanged.
- `main.ts` creates the connection and closes it on HMR dispose. `App.svelte` receives a `WhakapapaClient` but makes no call through it yet.
- No visible change: the Whakapapa page stays a placeholder.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `launch`: Āhau opens one Holochain connection per session and shares it between features.

## Impact

- Code: `src/holochain/` (new), `src/profile/client.ts`, `src/whakapapa/client.ts`, `src/app/main.ts`, `src/app/App.svelte`, `src/app/shell/Shell.svelte`, `vite.config.ts`, `tsconfig.app.json`, and their tests.
- Data: no entry, zome function, validation or visibility change. Existing source-chain data is untouched.
- Access: the dev signing key's grant is listed, not unrestricted, and covers exactly the functions that the feature clients call. Production launch behaviour (no dev grant) is unchanged.
- People: none directly. This is infrastructure for the whakapapa view.

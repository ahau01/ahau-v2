# Tasks

## 1. Shared connection

- [x] 1.1 Add `src/holochain/app-connection.ts` with memoised readiness, refusal before readiness, and the existing timeout, invalid-token and not-enabled failures. Cover the shared-socket, concurrent-readiness and refusal cases in `app-connection.test.ts`.
- [x] 1.2 Move dev connection setup to `src/holochain/dev-connection.ts`, with a listed grant derived from `PROFILE_FUNCTIONS` and `WHAKAPAPA_FUNCTIONS`. Update `vite.config.ts` and move its test.

## 2. Feature clients

- [x] 2.1 Build `createProfileClient` and `createWhakapapaClient` from an `AppConnection`, with their public APIs unchanged. Update the client and boundary tests.
- [x] 2.2 Create the connection in `main.ts`, close it on HMR dispose, and pass `whakapapaClient` through `App.svelte` and `Shell.svelte` without making any whakapapa call. Update the app and shell tests.

## 3. Split and verify

- [x] 3.1 Move only this change's files onto their own branch off `main`. Leave the view work (`src/whakapapa/view.ts`, `add.ts`, `WhakapapaPage.svelte`, `AddRelativeDialog.svelte`) on `taiaok/Whakapapa-view`, and keep the Whakapapa page a placeholder here. `test-support/whakapapa-client.ts` moves here because the app and shell tests pass its stub.
- [x] 3.2 Run `npm run build` and the Node test suite on the split branch, and launch the dev app to confirm that the profile still loads through the shared connection.

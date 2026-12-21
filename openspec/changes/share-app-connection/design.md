# Design

## Context

Before this change, `createProfileClient` owned its own `AppWebsocket`, and `src/profile/dev-connection.ts` fetched a dev app token and signing grant for it. `src/whakapapa/client.ts` had a parallel connection path. Using both features in one session needs either two connections or one shared one. See proposal.md for why.

## Goals / Non-Goals

**Goals:**

- One connection per app session, opened once even when several features wait for readiness at the same time.
- Feature clients depend on a narrow call capability, not on `AppWebsocket`.
- The dev grant lists the exact feature functions, and neither feature client imports the other.

**Non-Goals:**

- Any UI change. The Whakapapa page stays a placeholder until `build-own-whakapapa-view`.
- Changing production authentication, zome APIs, or capability semantics.

## Decisions

### A small connection owner, not a data service

`createAppConnection` returns `{ waitUntilReady, callZome, close }`.

- **Readiness is memoised.** Concurrent `waitUntilReady` calls share one in-flight attempt. A failed attempt is cleared so that "Try again" can retry.
- **It refuses rather than queues.** `callZome` before readiness throws "Not connected to Holochain: call waitUntilReady first". Queueing would hide startup failures that the launch spec says must be reported.
- **It keeps the existing failure cases** and reports each one plainly: a rejected token stops immediately, an app that isn't enabled closes the socket, and a timeout closes a late socket.

Feature clients keep their own role, zome and function names and their own result translation. There is no generic repository or service layer, because only one thing is shared: the call path.

### Dev allowlist lives with the connection owner

`src/holochain/dev-connection.ts` builds `DEV_ZOME_FUNCTIONS` from `PROFILE_FUNCTIONS` and `WHAKAPAPA_FUNCTIONS`, which each feature client exports. The grant is `listed`, so a new zome function is unreachable in dev until it is added deliberately. The admin port stays in the Vite dev server, and the page only receives the token and signing credentials.

### Pretend profile client still bypasses Holochain

`?pretend=…` still swaps in the pretend profile client in dev builds. The whakapapa client is always built on the real connection, because there is no pretend whakapapa dataset.

## Risks / Trade-offs

- **A shared connection is a single point of failure for every feature.** That was already true in practice: launch fails if the profile can't be read. A dropped socket after readiness is not reconnected by this change, as before.
- **The listed dev grant has to be kept in step with each client's function list.** This is mitigated by deriving the grant from the clients' exported constants, and by a boundary test.

## Migration Plan

No data migration. Rolling back restores the per-client connection with no effect on stored data.

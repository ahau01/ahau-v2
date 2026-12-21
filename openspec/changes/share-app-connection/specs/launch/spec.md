## ADDED Requirements

### Requirement: One Holochain connection per session
Āhau SHALL open one authenticated Holochain app connection per session and share it among its features. Features SHALL NOT call Holochain before that connection reports ready.

#### Scenario: Features waiting together share one connection
- **WHEN** the profile and whakapapa features both wait for Holochain at startup
- **THEN** Āhau opens exactly one app connection and both features report ready

#### Scenario: A call before readiness is refused
- **WHEN** a feature calls Holochain before the shared connection is ready
- **THEN** the call fails with a not-connected reason and nothing is written

#### Scenario: Dev grant covers only feature functions
- **WHEN** the development server issues a signing grant for the page
- **THEN** the grant lists exactly the profile and whakapapa functions the feature clients call, and no others

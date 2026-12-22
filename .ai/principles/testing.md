# Testing

## Scope and Coverage

- Place each Vitest `*.spec.ts` next to the source file under `src/`. Use `test/` only for shared test helpers, not specs.
- Use [vitest.config.ts](../../vitest.config.ts) as the source of truth for coverage thresholds and exclusions. Do not lower thresholds or add specs for excluded source files.
- Use the test scripts in [package.json](../../package.json). Run `npm run test:ci` for the type check and coverage together.

## Fixtures and Isolation

- Build domain fixtures with [DoFactory](../../test/DoFactory.ts), not inline objects. Override fields that matter to the assertion. If a factory is missing, add it to `DoFactory` with realistic Faker defaults.
- Never make real HTTP calls. Intercept requests with `axios-mock-adapter` on the shared Axios instance from [ApiService](../../src/services/ApiService.ts). Reset handlers between tests and register per-test responses with `replyOnce`.
- In new or touched specs, give each scenario a named `describe` block and write explicit `it` or `test` cases. Do not use `it.each` or `test.each`, including for data-driven cases.
- Name the top-level `describe` after the unit (e.g. `RolleStore` or `useBulkErrors`) and action or method groups after the action or method (e.g. `createRolle`). Name scenario groups for the condition under test (e.g. `when creation succeeds`).
- When a scenario needs setup, define a typed `const setup = (…) => …` inside its `describe` block. Call it from each test to get fresh state instead of initializing shared mutable state in `beforeEach`.
- Assert observable behavior: public state, rendered DOM, and emitted events. Name tests for the expected behavior or the condition and outcome.

## Store, Component, and Composable Specs

- **Stores:** Use a fresh real Pinia per test so actions execute. Verify initial state and cover each action's behavior and branches. For API-backed actions, assert how a successful response maps into state. Where handled, assert that structured errors set the returned `i18nKey` and unstructured failures set the fallback error code. Verify that `loading` is true during the request and false after both success and failure.
- **Components and views:** Reuse the plugins from [vitest.setup.ts](../../vitest.setup.ts). Reset the stores the test uses, seed their state directly, and stub actions that touch the network with `vi.fn()`. Use `enableAutoUnmount(afterEach)` for cleanup. Await `flushPromises()` after a mount or interaction that starts async work.
- **Composables:** When a composable uses stores, reuse the testing Pinia from the global setup and reset the relevant stores in `setup()`.

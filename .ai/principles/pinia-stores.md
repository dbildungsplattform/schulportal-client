# Pinia Stores

- Use typed Pinia option stores and export the named store type for consumers. See [RolleStore.ts](../../src/stores/RolleStore.ts) for the pattern.
- In API-backed actions, set `loading` before the request and reset it in `finally`. Local-only stores do not need `loading` or `errorCode`.
- When an action catches an API failure, set `errorCode` using [`getResponseErrorCode`](../../src/utils/errorHandlers.ts) with an appropriate fallback key. Do not silently swallow the failure.
- Follow [API Integration](api-integration.md) when creating API clients in stores.

# API Integration

## OpenAPI Client

- Never edit files under `src/api-client/generated/` by hand.
- Ask for explicit approval before running `npm run generate-client`. It regenerates the client from the running backend's OpenAPI specification.

## HTTP Requests

- Route HTTP calls through `axiosApiInstance` from `@/services/ApiService`. It adds `X-CSRF-Token` when available and redirects on `401` responses unless logout is in progress.
- Create API factory instances at module scope in stores and pass `axiosApiInstance` to them. Never instantiate them inside actions or components.

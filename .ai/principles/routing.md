# Routing

- Check route metadata against `AppRouteMeta` by using `satisfies readonly AppRoute[]` in [routes.ts](../../src/router/routes.ts).
- On protected routes, set `requiresAuth: true`, declare `layout`, and choose the required `requiredStepUpLevel`. Add `requiresPermission` when the route needs it. See [router types](../../src/router/index.ts) for valid permissions and [AuthStore.ts](../../src/stores/AuthStore.ts) for `StepUpLevel`.
- Use `AdminLayout` for authenticated admin views and `DefaultLayout` for public views.
- Lazy-load route views with `() => import(...)`. See the `person-management` route in [routes.ts](../../src/router/routes.ts) for an example.

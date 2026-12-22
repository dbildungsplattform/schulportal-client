# Styling, Theming, and Icons

- Use the shared Vuetify theme `shTheme` and the configured Material Design Icons set (e.g. `icon="mdi-check-circle"`). Both are configured in [vuetify.ts](../../src/plugins/vuetify.ts).
- Use Vuetify's `v-row` and `v-col` for layout grids rather than raw CSS grid or flex on layout elements.
- Use `scoped` on component `<style>` blocks. Use Vuetify props or scoped SCSS instead of inline `style` attributes in templates.
- Import `@/styles/variables` with `@use` in scoped SCSS and use the shared color variables in [variables.scss](../../src/styles/variables.scss) instead of hardcoding hex colors.
- Use Vuetify's `useDisplay()` when component logic needs breakpoint information.

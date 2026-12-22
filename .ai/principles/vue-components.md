# Vue Components

- Write Vue components with the Composition API and `<script setup lang="ts">`. Do not use the Options API or bare `defineComponent`.
- Put route-level pages in `src/views/`. Put reusable UI in `src/components/`, grouped by domain.
- When a component declares props or emits, define named `Props` or `Emits` types and pass them to `defineProps<Props>()` or `defineEmits<Emits>()`.
- Add a `data-testid` to each interactive element and to meaningful non-interactive elements such as error alerts. Use kebab-case and start with the feature or component name, e.g. `person-creation-error-alert`.

# Form Validation

- Define form validation schemas with Yup and pass them to vee-validate through `toTypedSchema` from `@vee-validate/yup`.
- Reuse the shared regex constants in [validation.ts](../../src/utils/validation.ts) instead of duplicating patterns in form schemas.

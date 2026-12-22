# Localization

- Put all user-facing strings in [de-DE.json](../../src/locales/de-DE.json) and use Vue I18n translation keys in templates and scripts instead of hardcoding text.
- Use `$t('key')` in Vue templates and `t('key')` from `useI18n()` in component scripts. Do not use component-local translations.

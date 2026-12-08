<script setup lang="ts">
  import PersonCreationPage from '@/components/admin/personen/PersonCreationPage.vue';
  import { usePersonCreation, type PersonCreationActions } from '@/composables/usePersonCreation';
  import { RollenSystemRecht } from '@/stores/RolleStore';
  import { useI18n, type Composer } from 'vue-i18n';

  const { t }: Composer = useI18n({ useScope: 'global' });
  const actions: PersonCreationActions = usePersonCreation('create-person-limited');
  const searchPermission: RollenSystemRecht = RollenSystemRecht.EingeschraenktNeueBenutzerErstellen;
</script>

<template>
  <PersonCreationPage
    v-bind="actions"
    :heading="t('admin.person.stateEmployeeSearch.anotherPerson')"
    heading-test-id="add-another-state-employee-headline"
    :create-label="t('admin.person.stateEmployeeSearch.createPerson')"
    :discard-label="t('cancel')"
    :create-another-label="t('admin.person.stateEmployeeSearch.createAnotherPerson')"
    success-message-key="admin.person.createdSuccessfully"
    :organisation-search-permission="searchPermission"
    :rollen-search-permission="searchPermission"
  />
</template>

<script setup lang="ts">
  import PersonCreationPage from '@/components/admin/personen/PersonCreationPage.vue';
  import { usePersonCreation, type PersonCreationActions } from '@/composables/usePersonCreation';
  import { RollenSystemRecht } from '@/stores/RolleStore';
  import { useI18n, type Composer } from 'vue-i18n';

  const { t }: Composer = useI18n({ useScope: 'global' });
  const actions: PersonCreationActions = usePersonCreation('create-person');
</script>

<template>
  <PersonCreationPage
    v-bind="actions"
    :heading="t('admin.person.addNew')"
    heading-test-id="create-person-headline"
    :create-label="t('admin.person.create')"
    :discard-label="t('admin.person.discard')"
    :create-another-label="t('admin.person.createAnother')"
    success-message-key="admin.person.addedSuccessfully"
    :organisation-search-permission="RollenSystemRecht.PersonenVerwalten"
  />
</template>

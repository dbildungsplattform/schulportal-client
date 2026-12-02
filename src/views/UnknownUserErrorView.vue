<script setup lang="ts">
  import SpshAlert from '@/components/alert/SpshAlert.vue';
  import { useAuthStore, type AuthStore } from '@/stores/AuthStore';

  const auth: AuthStore = useAuthStore();
</script>

<template>
  <SpshAlert
    :model-value="true"
    :title="$t('errors.UNKNOWN_USER.title')"
    :type="'warning'"
    :closable="false"
    :show-button="true"
    :button-text="$t('nav.logout')"
    :button-action="auth.logout"
    :text="$t('errors.UNKNOWN_USER.text')"
  />
</template>

<style scoped></style>

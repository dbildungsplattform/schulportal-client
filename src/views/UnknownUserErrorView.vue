<script setup lang="ts">
  import SpshAlert from '@/components/alert/SpshAlert.vue';
  import { useRouter, type Router } from 'vue-router';

  const router: Router = useRouter();

  function navigateToLogout(): void {
    router.push({ name: 'logout' });
  }
</script>

<template>
  <SpshAlert
    :model-value="true"
    :title="$t('errors.UNKNOWN_USER.title')"
    :type="'warning'"
    :closable="false"
    :show-button="true"
    :button-text="$t('nav.logout')"
    :button-action="navigateToLogout"
    :text="$t('errors.UNKNOWN_USER.text')"
  />
</template>

<style scoped></style>

<script setup lang="ts">
  import { onMounted } from 'vue';
  import { useAuthStore, type AuthStore } from '@/stores/AuthStore';

  const auth: AuthStore = useAuthStore();

  onMounted((): void => {
    auth.logout();
  });
</script>

<template>
  <div data-testid="logout-view" />
</template>

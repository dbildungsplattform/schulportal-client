<script setup lang="ts">
  import { onMounted, onUnmounted } from 'vue';
  import SpshAlert from '@/components/alert/SpshAlert.vue';
  import { useAuthStore, type AuthStore } from '@/stores/AuthStore';

  const auth: AuthStore = useAuthStore();
  const logoutRequest: AbortController = new AbortController();

  async function submitLogout(): Promise<void> {
    await auth.logout(logoutRequest.signal);
  }

  onMounted(async (): Promise<void> => {
    if (auth.isLoggingOut) {
      await submitLogout();
    }
  });

  onUnmounted((): void => {
    logoutRequest.abort();
  });
</script>

<template>
  <div data-testid="logout-view">
    <SpshAlert
      v-if="auth.logoutErrorCode"
      :model-value="true"
      :title="$t('nav.logout')"
      :text="$t('errors.LOGOUT_FAILED')"
      type="error"
      data-test-id-prefix="logout-error"
    />
    <v-row
      v-if="!auth.isLoggingOut"
      class="mt-4 justify-center"
      no-gutters
    >
      <v-btn
        class="primary"
        max-width="100%"
        data-testid="confirm-logout-button"
        @click="submitLogout"
      >
        {{ $t('nav.logout') }}
      </v-btn>
    </v-row>
  </div>
</template>

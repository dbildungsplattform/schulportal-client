<script setup lang="ts">
  import ProgressLinear from '@/components/ui/ProgressLinear.vue';
  import { useI18n, type Composer } from 'vue-i18n';

  type Props = {
    title: string;
    isRunning: boolean;
    progress: number;
    successMessage: string | null;
    failureMessage: string;
    testIdBase: string;
  };
  const props: Props = defineProps<Props>();

  type Emits = {
    (event: 'finish'): void;
  };
  const emit: Emits = defineEmits<Emits>();
  const { t }: Composer = useI18n({ useScope: 'global' });
</script>

<template>
  <h3 class="subtitle-1 pb-4">{{ props.title }}</h3>
  <p
    v-if="props.isRunning"
    class="text-center subtitle-2 mb-3"
  >
    {{ t('admin.doNotCloseBrowserNotice') }}
  </p>
  <p
    v-else-if="props.successMessage !== null"
    class="text-center bold mb-3"
    :data-testid="`${props.testIdBase}-success`"
    role="status"
  >
    {{ props.successMessage }}
  </p>
  <p
    v-else
    class="text-center bold mb-3"
  >
    {{ props.failureMessage }}
  </p>
  <ProgressLinear
    :aria-label="props.title"
    :model-value="props.progress"
    :data-testid="`${props.testIdBase}-progress`"
  />
  <div
    v-if="!props.isRunning"
    class="text-center my-4"
  >
    <v-btn
      class="primary"
      :data-testid="`${props.testIdBase}-finish`"
      @click="emit('finish')"
    >
      {{ t('close') }}
    </v-btn>
  </div>
</template>

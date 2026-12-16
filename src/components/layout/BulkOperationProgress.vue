<script setup lang="ts">
  import SuccessIcon from '@/components/icons/SuccessIcon.vue';
  import WarningIcon from '@/components/icons/WarningIcon.vue';
  import ProgressLinear from '@/components/ui/ProgressLinear.vue';
  import { useI18n, type Composer } from 'vue-i18n';

  type Props = {
    title: string;
    isRunning: boolean;
    progress: number;
    successMessage: string | null;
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
  <div>
    <p
      v-if="props.isRunning"
      class="text-center subtitle-2 mb-3"
      :data-testid="`${props.testIdBase}-notice`"
      role="status"
    >
      <WarningIcon class="mr-2" />
      {{ t('admin.doNotCloseBrowserNotice') }}
    </p>
    <div
      v-else-if="props.successMessage !== null"
      class="text-center bold mb-3"
      :data-testid="`${props.testIdBase}-success`"
      role="status"
    >
      <SuccessIcon :data-testid="`${props.testIdBase}-success-icon`" />
      <p class="mt-2">{{ props.successMessage }}</p>
    </div>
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
        type="button"
        :data-testid="`${props.testIdBase}-finish`"
        @click="emit('finish')"
      >
        {{ t('close') }}
      </v-btn>
    </div>
  </div>
</template>

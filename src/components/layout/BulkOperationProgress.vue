<script setup lang="ts">
  import ScreenreaderOutput from '@/components/alert/ScreenreaderOutput.vue';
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
    <ScreenreaderOutput
      class="d-block"
      :data-testid="`${props.testIdBase}-status`"
      :visible="props.isRunning || props.successMessage !== null"
    >
      <span
        v-if="props.isRunning"
        class="d-block text-center subtitle-2 mb-3"
        :data-testid="`${props.testIdBase}-notice`"
      >
        <WarningIcon class="mr-2" />
        {{ t('admin.doNotCloseBrowserNotice') }}
      </span>
      <span
        v-else-if="props.successMessage !== null"
        class="d-block text-center bold mb-3"
        :data-testid="`${props.testIdBase}-success`"
      >
        <SuccessIcon :data-testid="`${props.testIdBase}-success-icon`" />
        <span class="d-block mt-2">{{ props.successMessage }}</span>
      </span>
    </ScreenreaderOutput>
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

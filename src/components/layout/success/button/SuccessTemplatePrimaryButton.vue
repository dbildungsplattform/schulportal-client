<script setup lang="ts">
  import { type VNode } from 'vue';
  import SuccessTemplateBaseButton from './SuccessTemplateBaseButton.vue';

  type Props = {
    testId?: string;
  };
  const props: Props = defineProps<Props>();

  type Emits = {
    (event: 'click'): void;
  };

  const emit: Emits = defineEmits<Emits>();
  defineSlots<{ default(): VNode[] }>();
</script>

<template>
  <SuccessTemplateBaseButton
    appearance="primary"
    :test-id="props.testId ?? 'success-template-primary-button'"
    @click="emit('click')"
  >
    <slot />
  </SuccessTemplateBaseButton>
</template>

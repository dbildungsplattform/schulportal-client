<script setup lang="ts">
  import DialogLayout from '@/components/layout/DialogLayout.vue';
  import PrimaryButton from '@/components/ui/PrimaryButton.vue';
  import { useId, type ModelRef } from 'vue';

  type Props = {
    header: string;
    closeButtonTestId?: string;
  };

  const props: Props = defineProps<Props>();
  const isVisible: ModelRef<boolean> = defineModel<boolean>({ required: true });
  const titleId: string = useId();

  type Emits = {
    (event: 'close'): void;
  };
  const emit: Emits = defineEmits<Emits>();
</script>

<template>
  <DialogLayout
    :model-value="isVisible"
    :title-id="titleId"
    v-bind="{ 'max-width': '600px' }"
    @update:model-value="!$event && emit('close')"
  >
    <template #title>{{ props.header }}</template>
    <slot name="message" />
    <template #actions>
      <PrimaryButton
        :data-testid="props.closeButtonTestId"
        @click.stop="emit('close')"
      >
        {{ $t('close') }}
      </PrimaryButton>
    </template>
  </DialogLayout>
</template>

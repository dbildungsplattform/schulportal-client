<script setup lang="ts">
  import DialogLayout from '@/components/layout/DialogLayout.vue';
  import PrimaryButton from '@/components/ui/PrimaryButton.vue';
  import SecondaryButton from '@/components/ui/SecondaryButton.vue';
  import { useId, type ModelRef } from 'vue';

  type Props = {
    header: string;
    confirmButtonTestId: string;
  };

  const props: Props = defineProps<Props>();
  const isVisible: ModelRef<boolean> = defineModel<boolean>({ required: true });
  const titleId: string = useId();

  type Emits = {
    (event: 'confirm'): void;
    (event: 'cancel'): void;
  };
  const emit: Emits = defineEmits<Emits>();
</script>

<template>
  <DialogLayout
    :model-value="isVisible"
    :title-id="titleId"
    v-bind="{ 'max-width': '600px' }"
    @update:model-value="emit('cancel')"
  >
    <template #title>{{ props.header }}</template>
    <slot name="message" />
    <template #actions>
      <SecondaryButton @click.stop="emit('cancel')">
        {{ $t('no') }}
      </SecondaryButton>
      <PrimaryButton
        :data-testid="props.confirmButtonTestId"
        @click.stop="emit('confirm')"
      >
        {{ $t('yes') }}
      </PrimaryButton>
    </template>
  </DialogLayout>
</template>

<script setup lang="ts">
  import DialogLayout from '@/components/layout/DialogLayout.vue';
  import PrimaryButton from '@/components/ui/PrimaryButton.vue';
  import SecondaryButton from '@/components/ui/SecondaryButton.vue';
  import { computed, useId, type Ref, type WritableComputedRef } from 'vue';
  import { useDisplay } from 'vuetify';

  // Define the type for the props
  type Props = {
    confirmUnsavedChangesAction?: () => void;
    canCommit?: boolean;
    createButtonLabel: string;
    discardButtonLabel: string;
    hideActions?: boolean;
    hideNotice?: boolean;
    id: string;
    isLoading?: boolean;
    onDiscard: () => void;
    onSubmit: () => void;
    showUnsavedChangesDialog?: boolean;
    centerButtons?: boolean;
  };
  // Type annotation for props
  type PropsWithDefaults = Props & {
    canCommit: boolean;
  };

  // Explicitly type the props with default values
  const props: PropsWithDefaults = withDefaults(defineProps<Props>(), {
    canCommit: true,
  });

  const emit: (event: 'onShowDialogChange', value?: boolean) => void = defineEmits(['onShowDialogChange']);

  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();
  const unsavedChangesTitleId: string = useId();

  const showDialogValue: WritableComputedRef<boolean> = computed({
    get(): boolean {
      return props.showUnsavedChangesDialog ?? false;
    },
    set(newValue: boolean): void {
      emit('onShowDialogChange', newValue);
    },
  });
</script>

<template>
  <v-form
    :data-testid="id"
    @submit.prevent="onSubmit"
  >
    <v-container class="px-3 px-sm-16">
      <v-row
        v-if="!hideActions && !hideNotice"
        class="align-center flex-nowrap pb-4"
        no-gutters
      >
        <v-icon
          aria-hidden="true"
          icon="mdi-alert-circle-outline"
          size="small"
          class="mr-2"
        ></v-icon>
        <label
          class="subtitle-2"
          data-testid="mandatory-fields-notice"
          >{{ $t('admin.mandatoryFieldsNotice') }}</label
        >
      </v-row>
      <v-container class="px-lg-16">
        <slot />
      </v-container>
    </v-container>
    <v-divider
      v-if="!hideActions"
      class="border-opacity-100 rounded"
      color="#E5EAEF"
      thickness="5px"
    />
    <v-row
      v-if="!hideActions"
      class="px-2 py-3 justify-center"
    >
      <v-spacer
        v-if="!centerButtons"
        class="hidden-sm-and-down"
      />
      <v-col
        cols="12"
        sm="6"
        md="auto"
      >
        <v-btn
          :block="mdAndDown"
          class="secondary"
          :data-testid="`${id}-discard-button`"
          @click.stop="onDiscard"
        >
          {{ discardButtonLabel }}
        </v-btn>
      </v-col>
      <v-col
        cols="12"
        sm="6"
        md="auto"
      >
        <v-btn
          :block="mdAndDown"
          class="primary"
          :data-testid="`${id}-submit-button`"
          :disabled="!canCommit || isLoading"
          v-bind="{ type: 'submit' }"
        >
          {{ createButtonLabel }}
        </v-btn>
      </v-col>
    </v-row>
  </v-form>

  <!-- Warning dialog for unsaved changes -->
  <DialogLayout
    ref="unsaved-changes-dialog"
    v-model="showDialogValue"
    data-testid="unsaved-changes-dialog"
    :title-id="unsavedChangesTitleId"
    hide-close-button
  >
    <template #title>{{ $t('unsavedChanges.title') }}</template>
    <p data-testid="unsaved-changes-warning-text">
      {{ $t('unsavedChanges.message') }}
    </p>
    <template #actions>
      <SecondaryButton
        data-testid="confirm-unsaved-changes-button"
        @click.stop="confirmUnsavedChangesAction"
      >
        {{ $t('yes') }}
      </SecondaryButton>
      <PrimaryButton
        data-testid="close-unsaved-changes-dialog-button"
        @click.stop="showDialogValue = false"
      >
        {{ $t('no') }}
      </PrimaryButton>
    </template>
  </DialogLayout>
</template>

<style></style>

<script setup lang="ts">
  import PersonBulkError from '@/components/admin/personen/PersonBulkError.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import BulkOperationProgress from '@/components/layout/BulkOperationProgress.vue';
  import { useBulkErrors, type BulkErrorList } from '@/composables/useBulkErrors';
  import { useBulkOperationStore, type BulkOperationStore } from '@/stores/BulkOperationStore';
  import type { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
  import { OperationType } from '@/stores/types/bulkOperationTypes';
  import { computed, ref, useId, type ComputedRef, type Ref } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import { useDisplay } from 'vuetify';

  type Props = {
    isDialogVisible: boolean;
    selectedPersonen: Map<string, PersonWithZuordnungen>;
    selectedSchuleId: string;
    operationType: OperationType.LOCK_PERSON | OperationType.UNLOCK_PERSON;
  };
  type Emits = {
    (event: 'update:dialogExit', finished: boolean): void;
  };
  const props: Props = defineProps<Props>();
  const emit: Emits = defineEmits<Emits>();
  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();
  const bulkOperationStore: BulkOperationStore = useBulkOperationStore();
  const showDialog: Ref<boolean> = ref(props.isDialogVisible);
  const showErrorDialog: Ref<boolean> = ref(false);
  const confirmedUnlock: Ref<boolean> = ref(false);
  const confirmationId: string = useId();
  const actionTitle: ComputedRef<string> = computed((): string =>
    t(props.operationType === OperationType.LOCK_PERSON ? 'person.lockUser' : 'person.unlockUser'),
  );
  const confirmation: ComputedRef<string> = computed((): string => {
    let confirmationKey: string = 'admin.person.bulkUnlock.confirmation';
    if (props.operationType === OperationType.LOCK_PERSON) {
      confirmationKey = 'admin.person.bulkLock.confirmation';
    } else if (confirmedUnlock.value) {
      confirmationKey = 'admin.person.bulkUnlock.approval';
    }
    return t(confirmationKey);
  });
  const successMessage: ComputedRef<string | null> = computed((): string | null =>
    bulkOperationStore.currentOperation?.successMessage ? t(bulkOperationStore.currentOperation.successMessage) : null,
  );
  const bulkErrorList: ComputedRef<BulkErrorList[]> = computed((): BulkErrorList[] =>
    useBulkErrors(t, props.selectedPersonen),
  );

  function closeDialog(finished: boolean): void {
    bulkOperationStore.resetState();
    showDialog.value = false;
    emit('update:dialogExit', finished);
  }

  async function submit(): Promise<void> {
    if (bulkOperationStore.currentOperation?.isRunning || props.selectedPersonen.size === 0) {
      return;
    }
    if (props.operationType === OperationType.UNLOCK_PERSON && !confirmedUnlock.value) {
      confirmedUnlock.value = true;
      return;
    }
    await bulkOperationStore.bulkLockPersonen(
      Array.from(props.selectedPersonen.keys()),
      props.selectedSchuleId,
      props.operationType,
    );
    showErrorDialog.value = (bulkOperationStore.currentOperation?.errors.size ?? 0) > 0;
  }

  function handleErrorDialog(isVisible: boolean): void {
    showErrorDialog.value = isVisible;
    if (!isVisible) {
      closeDialog(true);
    }
  }
</script>

<template>
  <v-dialog
    v-model="showDialog"
    :aria-label="actionTitle"
    persistent
  >
    <LayoutCard
      :header="actionTitle"
      data-testid="person-bulk-lock-layout-card"
    >
      <v-container
        v-if="!bulkOperationStore.currentOperation?.isRunning && !bulkOperationStore.currentOperation?.complete"
        class="my-4"
      >
        <v-row class="justify-center">
          <v-col
            v-bind="{ id: confirmationId }"
            cols="12"
            class="text-body bold text-center"
            data-testid="person-bulk-lock-confirmation-text"
            aria-live="polite"
            aria-atomic="true"
          >
            {{ confirmation }}
          </v-col>
        </v-row>
      </v-container>
      <v-container
        v-else
        class="my-4"
      >
        <BulkOperationProgress
          v-if="bulkOperationStore.currentOperation"
          :title="actionTitle"
          :is-running="bulkOperationStore.currentOperation.isRunning"
          :progress="bulkOperationStore.currentOperation.progress"
          :success-message="successMessage"
          test-id-base="person-bulk-lock"
          @finish="closeDialog(true)"
        />
      </v-container>
      <v-card-actions
        v-if="!bulkOperationStore.currentOperation?.isRunning && !bulkOperationStore.currentOperation?.complete"
        class="justify-center"
      >
        <v-row class="py-3 px-2 justify-center">
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              :block="mdAndDown"
              class="secondary"
              data-testid="person-bulk-lock-cancel-button"
              @click="closeDialog(false)"
            >
              {{ t('cancel') }}
            </v-btn>
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              :block="mdAndDown"
              :disabled="props.selectedPersonen.size === 0"
              :aria-describedby="confirmationId"
              class="primary"
              data-testid="person-bulk-lock-submit-button"
              @click="submit"
            >
              {{
                props.operationType === OperationType.UNLOCK_PERSON && !confirmedUnlock
                  ? t('admin.person.bulkUnlock.continue')
                  : actionTitle
              }}
            </v-btn>
          </v-col>
        </v-row>
      </v-card-actions>
    </LayoutCard>
  </v-dialog>
  <PersonBulkError
    v-if="showErrorDialog"
    :bulk-operation-name="actionTitle"
    :is-dialog-visible="showErrorDialog"
    :errors="bulkErrorList"
    @update:is-dialog-visible="handleErrorDialog"
  />
</template>

<script setup lang="ts">
  import PersonBulkError from '@/components/admin/personen/PersonBulkError.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import BulkOperationProgress from '@/components/layout/BulkOperationProgress.vue';
  import { useBulkErrors, type BulkErrorList } from '@/composables/useBulkErrors';
  import { useBulkOperationStore, type BulkOperationStore } from '@/stores/BulkOperationStore';
  import { usePersonStore, type PersonStore } from '@/stores/PersonStore';
  import type { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
  import { computed, ref, type ComputedRef, type Ref } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import { useDisplay } from 'vuetify';

  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();

  const bulkOperationStore: BulkOperationStore = useBulkOperationStore();
  const personStore: PersonStore = usePersonStore();

  const successMessage: ComputedRef<string | null> = computed((): string | null =>
    bulkOperationStore.currentOperation?.successMessage ? t(bulkOperationStore.currentOperation.successMessage) : null,
  );

  const showErrorDialog: Ref<boolean, boolean> = ref(false);

  type Props = {
    errorCode: string;
    isLoading: boolean;
    isDialogVisible: boolean;
    selectedPersonen: Map<string, PersonWithZuordnungen>;
  };

  type Emits = (event: 'update:dialogExit', finished: boolean) => void;

  const props: Props = defineProps<Props>();
  const emit: Emits = defineEmits<Emits>();
  const showDeletePersonDialog: Ref<boolean> = ref(props.isDialogVisible);

  // Define the error list for the selected persons using the useBulkErrors composable
  const bulkErrorList: ComputedRef<BulkErrorList[]> = computed(() => useBulkErrors(t, props.selectedPersonen));

  function closeDeletePersonDialog(finished: boolean): void {
    if (bulkOperationStore.currentOperation) {
      bulkOperationStore.resetState();
    }
    personStore.errorCode = '';
    showDeletePersonDialog.value = false;
    emit('update:dialogExit', finished);
  }

  async function handleDeletePerson(personIDs: string[]): Promise<void> {
    await bulkOperationStore.bulkPersonenDelete(personIDs);

    if (bulkOperationStore.currentOperation?.errors && bulkOperationStore.currentOperation.errors.size > 0) {
      showErrorDialog.value = true;
    }
  }
</script>

<template>
  <v-dialog
    ref="deletePersonBulkDialog"
    v-model="showDeletePersonDialog"
    persistent
  >
    <LayoutCard
      data-testid="person-delete-layout-card"
      :header="$t('admin.person.deletePerson')"
    >
      <v-container
        v-if="bulkOperationStore.currentOperation?.progress === 0 && !bulkOperationStore.currentOperation.isRunning"
        class="mt-8 mb-4"
      >
        <v-row class="text-body bold justify-center">
          <span data-testid="person-delete-confirmation-text">
            {{ t('admin.person.deletePersonBulkConfirmation') }}
          </span>
        </v-row>
      </v-container>

      <v-container
        v-else-if="bulkOperationStore.currentOperation"
        class="mt-4"
      >
        <BulkOperationProgress
          :title="t('admin.person.deletePerson')"
          :is-running="bulkOperationStore.currentOperation.isRunning"
          :progress="bulkOperationStore.currentOperation.progress"
          :success-message="successMessage"
          test-id-base="person-delete"
          @finish="closeDeletePersonDialog(true)"
        />
      </v-container>

      <v-card-actions
        v-if="bulkOperationStore.currentOperation?.progress === 0 && !bulkOperationStore.currentOperation.isRunning"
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
              data-testid="person-delete-discard-button"
              @click="closeDeletePersonDialog(false)"
            >
              {{ $t('cancel') }}
            </v-btn>
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              :block="mdAndDown"
              :disabled="bulkOperationStore.currentOperation?.isRunning"
              class="primary"
              data-testid="person-delete-submit-button"
              v-bind="{ type: 'submit' }"
              @click="handleDeletePerson(Array.from(props.selectedPersonen.keys()))"
            >
              {{ $t('admin.person.deletePerson') }}
            </v-btn>
          </v-col>
        </v-row>
      </v-card-actions>
    </LayoutCard>
  </v-dialog>
  <template v-if="showErrorDialog">
    <PersonBulkError
      :bulk-operation-name="$t('admin.person.deletePerson')"
      :is-dialog-visible="showErrorDialog"
      :errors="bulkErrorList"
      @update:is-dialog-visible="
        (val: boolean) => {
          showErrorDialog = val;
          if (!val) {
            closeDeletePersonDialog(true);
          }
        }
      "
    />
  </template>
</template>

<script setup lang="ts">
  import PersonBulkError from '@/components/admin/personen/PersonBulkError.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import BulkOperationProgress from '@/components/layout/BulkOperationProgress.vue';
  import { useBulkErrors, type BulkErrorList } from '@/composables/useBulkErrors';
  import { useBulkOperationStore, type BulkOperationStore } from '@/stores/BulkOperationStore';
  import { type Organisation } from '@/stores/OrganisationStore';
  import type { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
  import { getDisplayNameForOrg } from '@/utils/formatting';
  import { computed, ref, type ComputedRef, type Ref } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import { useDisplay } from 'vuetify';

  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();

  const bulkOperationStore: BulkOperationStore = useBulkOperationStore();

  type Props = {
    isDialogVisible: boolean;
    selectedPersonen: Map<string, PersonWithZuordnungen>;
    selectedOrganisation: Organisation;
  };

  type Emits = (event: 'update:dialogExit', finished: boolean) => void;

  const props: Props = defineProps<Props>();
  const emit: Emits = defineEmits<Emits>();

  function closeDialog(finished: boolean): void {
    bulkOperationStore.resetState();
    emit('update:dialogExit', finished);
  }

  const showErrorDialog: Ref<boolean, boolean> = ref(false);

  // Define the error list for the selected persons using the useBulkErrors composable
  const bulkErrorList: ComputedRef<BulkErrorList[]> = computed(() => useBulkErrors(t, props.selectedPersonen));

  async function handleOrgUnassign(): Promise<void> {
    await bulkOperationStore.bulkUnassignPersonenFromOrg(
      props.selectedOrganisation.id,
      Array.from(props.selectedPersonen.keys()),
    );

    if (bulkOperationStore.currentOperation?.errors && bulkOperationStore.currentOperation.errors.size > 0) {
      showErrorDialog.value = true;
    }
  }
</script>

<template>
  <v-dialog
    :model-value="props.isDialogVisible"
    persistent
  >
    <LayoutCard
      data-testid="org-unassign-layout-card"
      :header="$t('admin.person.bulkUnassignOrganisation.cancelZuordnung')"
    >
      <!-- Initial block -->
      <v-container
        v-if="bulkOperationStore.currentOperation?.progress === 0 && !bulkOperationStore.currentOperation.isRunning"
        class="mt-8 mb-4"
      >
        <v-row class="text-body bold justify-center">
          <v-col
            class="text-center"
            cols="10"
          >
            <div data-testid="org-unassign-confirmation-text">
              {{ t('admin.person.bulkUnassignOrganisation.confirmation') }}
            </div>
            <div data-testid="org-unassign-affected-school">
              {{
                t('admin.person.bulkUnassignOrganisation.affectedSchule', {
                  schule: getDisplayNameForOrg(selectedOrganisation),
                })
              }}
            </div>
          </v-col>
        </v-row>
      </v-container>

      <v-container
        v-else-if="bulkOperationStore.currentOperation"
        class="mt-4"
      >
        <BulkOperationProgress
          :title="t('admin.person.bulkUnassignOrganisation.cancelZuordnung')"
          :is-running="bulkOperationStore.currentOperation.isRunning"
          :progress="bulkOperationStore.currentOperation.progress"
          :success-message="
            bulkOperationStore.currentOperation.complete && bulkOperationStore.currentOperation.errors.size === 0
              ? t('admin.person.bulkUnassignOrganisation.success')
              : null
          "
          test-id-base="org-unassign"
          @finish="closeDialog(true)"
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
              data-testid="org-unassign-discard-button"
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
              :disabled="bulkOperationStore.currentOperation?.isRunning"
              class="primary"
              data-testid="org-unassign-submit-button"
              v-bind="{ type: 'submit' }"
              @click="handleOrgUnassign()"
            >
              {{ t('admin.person.bulkUnassignOrganisation.cancelZuordnung') }}
            </v-btn>
          </v-col>
        </v-row>
      </v-card-actions>
    </LayoutCard>
  </v-dialog>
  <template v-if="showErrorDialog">
    <PersonBulkError
      :bulk-operation-name="$t('admin.person.bulkUnassignOrganisation.cancelZuordnung')"
      :is-dialog-visible="showErrorDialog"
      :errors="bulkErrorList"
      @update:is-dialog-visible="
        (val: boolean) => {
          showErrorDialog = val;
          if (!val) {
            closeDialog(true);
          }
        }
      "
    />
  </template>
</template>

<style></style>

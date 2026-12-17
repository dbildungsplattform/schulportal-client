<script setup lang="ts">
  import PersonBulkError from '@/components/admin/personen/PersonBulkError.vue';
  import PersonenkontextCreate from '@/components/admin/personen/PersonenkontextCreate.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import BulkOperationProgress from '@/components/layout/BulkOperationProgress.vue';
  import { type BulkErrorList, useBulkErrors } from '@/composables/useBulkErrors';
  import { type BulkOperationStore, useBulkOperationStore } from '@/stores/BulkOperationStore';
  import { type Organisation } from '@/stores/OrganisationStore';
  import { OperationContext, RolleDialogMode } from '@/stores/PersonenkontextStore';
  import {
    RollenArt,
    RollenSystemRecht,
    type RolleResponse,
    RolleStore,
    type TranslatedRolleWithAttrs,
    useRolleStore,
  } from '@/stores/RolleStore';
  import type { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
  import { toTypedSchema } from '@vee-validate/yup';
  import { type BaseFieldProps, type FormContext, type TypedSchema, useForm } from 'vee-validate';
  import { computed, type ComputedRef, ref, type Ref } from 'vue';
  import { type Composer, useI18n } from 'vue-i18n';
  import { useDisplay } from 'vuetify';
  import { mixed, object } from 'yup';

  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();

  const bulkOperationStore: BulkOperationStore = useBulkOperationStore();

  type Props = {
    isDialogVisible: boolean;
    selectedPersonen: Map<string, PersonWithZuordnungen>;
    selectedOrganisationFromFilter: Organisation;
    selectedRolleFromFilter?: RolleResponse;
  };

  type Emits = {
    (event: 'update:dialogExit', finished: boolean): void;
  };
  const props: Props = defineProps<Props>();
  const emit: Emits = defineEmits<Emits>();

  const rolleStore: RolleStore = useRolleStore();

  function closeDialog(finished: boolean): void {
    bulkOperationStore.resetState();
    emit('update:dialogExit', finished);
  }
  const showErrorDialog: Ref<boolean, boolean> = ref(false);

  // Local state for selectedOrganisation to avoid mutating the prop directly
  const selectedOrganisationFromFilter: Ref<Organisation> = ref<Organisation>(props.selectedOrganisationFromFilter);

  // Define the error list for the selected persons using the useBulkErrors composable
  const bulkErrorList: ComputedRef<BulkErrorList[]> = computed(() => useBulkErrors(t, props.selectedPersonen));

  type RolleUnassignForm = {
    selectedRolle: TranslatedRolleWithAttrs;
  };

  const validationSchema = (): TypedSchema<RolleUnassignForm> => {
    return toTypedSchema(
      object({
        selectedRolle: mixed<TranslatedRolleWithAttrs>().required(t('admin.rolle.rules.rolle.required')),
      }),
    );
  };

  const initialRolle: ComputedRef<TranslatedRolleWithAttrs | undefined> = computed(() => {
    const rolle: RolleResponse | undefined = props.selectedRolleFromFilter;
    return rolle
      ? { value: rolle.id, title: rolle.name, rollenart: rolle.rollenart, merkmale: rolle.merkmale }
      : undefined;
  });

  const getVuetifyConfig = (state: {
    errors: Array<string>;
  }): { props: { error: boolean; 'error-messages': Array<string> } } => ({
    props: {
      error: !!state.errors.length,
      'error-messages': state.errors,
    },
  });

  const formContext: FormContext<RolleUnassignForm, RolleUnassignForm> = useForm<RolleUnassignForm>({
    validationSchema: validationSchema(),
    initialValues: {
      selectedRolle: initialRolle.value,
    },
  });

  const [selectedRolle, selectedRolleProps]: [
    Ref<TranslatedRolleWithAttrs | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedRolle', getVuetifyConfig);

  function handleFieldReset(field: string): void {
    if (field === 'selectedRolle') {
      selectedRolle.value = undefined;
    }
  }

  const handleRolleUnassign: (event?: Event) => Promise<Promise<void> | undefined> = formContext.handleSubmit(
    async (values: RolleUnassignForm): Promise<void> => {
      const selectedRolleValue: TranslatedRolleWithAttrs = values.selectedRolle;
      await bulkOperationStore.bulkUnassignPersonenFromRolle(
        selectedOrganisationFromFilter.value.id,
        selectedRolleValue.value,
        [...props.selectedPersonen.keys()],
        selectedRolleValue.rollenart === RollenArt.Lern,
      );

      if (bulkOperationStore.currentOperation?.errors && bulkOperationStore.currentOperation.errors.size > 0) {
        showErrorDialog.value = true;
      }
    },
  );
</script>

<template>
  <v-dialog
    :model-value="props.isDialogVisible"
    :capture-focus="false"
    persistent
  >
    <LayoutCard
      data-testid="rolle-unassign-layout-card"
      :header="$t('admin.rolle.bulkRollenzuordnung.unassignRolleZuordnung')"
    >
      <!-- Initial block -->
      <v-container
        v-if="bulkOperationStore.currentOperation?.progress === 0 && !bulkOperationStore.currentOperation.isRunning"
        class="mt-8 mb-4"
      >
        <template v-if="bulkOperationStore.currentOperation?.progress === 0">
          <PersonenkontextCreate
            v-if="bulkOperationStore.currentOperation?.progress === 0"
            ref="personenkontext-create"
            :operation-context="OperationContext.PERSON_BEARBEITEN"
            :organisation-search-permission="RollenSystemRecht.PersonenVerwalten"
            :rolleDialogMode="RolleDialogMode.UNASSIGN"
            :show-headline="false"
            :selected-organisation="selectedOrganisationFromFilter"
            :initial-organisation="props.selectedOrganisationFromFilter"
            :rollen="rolleStore.rollenForPersonenkontextCreation"
            :selected-rolle-props="selectedRolleProps"
            v-model:selected-rolle="selectedRolle"
            @field-reset="handleFieldReset($event)"
          />
        </template>
      </v-container>

      <v-container
        v-else-if="bulkOperationStore.currentOperation"
        class="mt-4"
      >
        <BulkOperationProgress
          :title="t('admin.rolle.bulkRollenzuordnung.unassignRolleZuordnung')"
          :is-running="bulkOperationStore.currentOperation.isRunning"
          :progress="bulkOperationStore.currentOperation.progress"
          :success-message="
            bulkOperationStore.currentOperation.complete && bulkOperationStore.currentOperation.errors.size === 0
              ? t('admin.rolle.bulkRollenzuordnung.success')
              : null
          "
          test-id-base="rolle-unassign"
          @finish="closeDialog(true)"
        />
      </v-container>

      <v-card-actions
        v-if="bulkOperationStore.currentOperation?.progress === 0 && !bulkOperationStore.currentOperation.isRunning"
      >
        <v-row class="py-3 px-2 justify-end">
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              :block="mdAndDown"
              class="secondary"
              data-testid="rolle-unassign-discard-button"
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
              class="primary"
              data-testid="rolle-unassign-submit-button"
              type="submit"
              @click="handleRolleUnassign()"
            >
              {{ t('admin.rolle.bulkRollenzuordnung.unassignRolleZuordnung') }}
            </v-btn>
          </v-col>
        </v-row>
      </v-card-actions>
    </LayoutCard>
  </v-dialog>
  <template v-if="showErrorDialog">
    <PersonBulkError
      :bulk-operation-name="$t('admin.rolle.bulkRollenzuordnung.unassignRolleZuordnung')"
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

<script setup lang="ts">
  import PersonBulkError from '@/components/admin/personen/PersonBulkError.vue';
  import PersonenkontextCreate from '@/components/admin/personen/PersonenkontextCreate.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import { type BulkErrorList, useBulkErrors } from '@/composables/useBulkErrors';
  import { type BulkOperationStore, useBulkOperationStore } from '@/stores/BulkOperationStore';
  import { Organisation } from '@/stores/OrganisationStore';
  import {
    KlassenOption,
    OperationContext,
    type PersonenkontextStore,
    RolleDialogMode,
    usePersonenkontextStore,
  } from '@/stores/PersonenkontextStore';
  import { RollenArt, RollenMerkmal, RollenSystemRecht, TranslatedRolleWithAttrs } from '@/stores/RolleStore';
  import type { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
  import { type BefristungUtilsType, isBefristungspflichtRolle, useBefristungUtils } from '@/utils/befristung';
  import { formatDateToISO, getNextSchuljahresende } from '@/utils/date';
  import { befristungSchema } from '@/utils/validationPersonenkontext';
  import { toTypedSchema } from '@vee-validate/yup';
  import { type BaseFieldProps, type FormContext, type TypedSchema, useForm } from 'vee-validate';
  import { computed, type ComputedRef, ref, type Ref, watchEffect } from 'vue';
  import { type Composer, useI18n } from 'vue-i18n';
  import { useDisplay } from 'vuetify';
  import { mixed, object, string, StringSchema } from 'yup';

  type Props = {
    errorCode: string;
    rollen: TranslatedRolleWithAttrs[];
    isLoading: boolean;
    isDialogVisible: boolean;
    selectedPersonen: Map<string, PersonWithZuordnungen>;
  };

  type Emits = {
    (event: 'update:isDialogVisible', isDialogVisible: boolean): void;
    (event: 'update:getUebersichten'): void;
  };

  const props: Props = defineProps<Props>();
  const emit: Emits = defineEmits<Emits>();

  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();

  const personenkontextStore: PersonenkontextStore = usePersonenkontextStore();
  const bulkOperationStore: BulkOperationStore = useBulkOperationStore();

  const showModifyRolleDialog: Ref<boolean> = ref(props.isDialogVisible);
  const showErrorDialog: Ref<boolean, boolean> = ref(false);
  const calculatedBefristung: Ref<string | undefined> = ref('');
  const isBefristungRequired: Ref<boolean, boolean> = ref(false);

  const successMessage: ComputedRef<string> = computed(() =>
    bulkOperationStore.currentOperation?.successMessage ? t(bulkOperationStore.currentOperation.successMessage) : '',
  );

  // Define the error list for the selected persons using the useBulkErrors composable
  const bulkErrorList: ComputedRef<BulkErrorList[]> = computed(() => useBulkErrors(t, props.selectedPersonen));

  // Define the form validation schema for the Personenkontext
  export type ZuordnungCreationForm = {
    selectedRolle: TranslatedRolleWithAttrs;
    selectedOrganisation: Organisation;
    selectedKlassenOption: string;
    selectedKlasseForRadio: string;
    selectedBefristung: Date;
    selectedBefristungOption: string;
  };

  function needsNewKlasse(rolle: TranslatedRolleWithAttrs | undefined, option: string | undefined): boolean {
    return rolle?.rollenart === RollenArt.Lern && option === KlassenOption.SELECT_NEW_KLASSE;
  }

  const validationSchema = (): TypedSchema<ZuordnungCreationForm> => {
    return toTypedSchema(
      object({
        selectedRolle: mixed<TranslatedRolleWithAttrs>().required(t('admin.rolle.rules.rolle.required')),
        selectedOrganisation: mixed<Organisation>().required(t('admin.organisation.rules.organisation.required')),
        selectedKlassenOption: string(),
        selectedKlasseForRadio: string().when(['selectedRolle', 'selectedKlassenOption'], {
          is: needsNewKlasse,
          then: (schema: StringSchema) => schema.required(t('admin.klasse.rules.klasse.required')),
          otherwise: (schema: StringSchema) => schema.notRequired(),
        }),
        selectedBefristung: befristungSchema(t),
      }),
    );
  };

  const getVuetifyConfig = (state: {
    errors: Array<string>;
  }): { props: { error: boolean; 'error-messages': Array<string> } } => ({
    props: {
      error: !!state.errors.length,
      'error-messages': state.errors,
    },
  });

  const formContext: FormContext<ZuordnungCreationForm, ZuordnungCreationForm> = useForm<ZuordnungCreationForm>({
    validationSchema: validationSchema(),
  });

  const [selectedOrganisation, selectedOrganisationProps]: [
    Ref<Organisation | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedOrganisation', getVuetifyConfig);

  const [selectedRolle, selectedRolleProps]: [
    Ref<TranslatedRolleWithAttrs | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedRolle', getVuetifyConfig);

  const [selectedKlassenOption, selectedKlassenOptionProps]: [
    Ref<string | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedKlassenOption', getVuetifyConfig);

  const [selectedKlasseForRadio, selectedKlasseForRadioProps]: [
    Ref<string | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedKlasseForRadio', getVuetifyConfig);

  const requiresNewKlasse: ComputedRef<boolean> = computed(() =>
    needsNewKlasse(selectedRolle.value, selectedKlassenOption.value),
  );

  const canSubmit: ComputedRef<boolean> = computed(
    (): boolean =>
      !!selectedOrganisation.value &&
      !!selectedRolle.value &&
      (!requiresNewKlasse.value || !!selectedKlasseForRadio.value) &&
      formContext.meta.value.valid &&
      !formContext.meta.value.pending &&
      !formContext.isSubmitting.value &&
      !bulkOperationStore.currentOperation?.isRunning,
  );

  const selectedRollen: ComputedRef<TranslatedRolleWithAttrs[]> = computed(() => {
    return selectedRolle.value ? [selectedRolle.value] : [];
  });

  const [selectedBefristung, selectedBefristungProps]: [
    Ref<string | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedBefristung', getVuetifyConfig);

  const [selectedBefristungOption, selectedBefristungOptionProps]: [
    Ref<string | undefined>,
    Ref<BaseFieldProps & { error: boolean; 'error-messages': Array<string> }>,
  ] = formContext.defineField('selectedBefristungOption', getVuetifyConfig);

  const showKopersHint: ComputedRef<boolean> = computed(() => {
    return selectedRolle.value?.merkmale?.includes(RollenMerkmal.KopersPflicht) ?? false;
  });

  const showKlasseHint: ComputedRef<boolean> = computed(() => {
    if (!selectedRolle.value) {
      return false;
    }
    return selectedRolle.value.rollenart === RollenArt.Lern;
  });

  watchEffect(async () => {
    if (selectedRolle.value) {
      isBefristungRequired.value = await isBefristungspflichtRolle([selectedRolle.value]);
    } else {
      isBefristungRequired.value = false;
    }
  });

  const {
    handleBefristungUpdate,
    handleBefristungOptionUpdate,
    setupRolleWatcher,
    setupWatchers,
  }: BefristungUtilsType = useBefristungUtils({
    formContext,
    selectedBefristung,
    selectedBefristungOption,
    calculatedBefristung,
    selectedRollen,
  });
  setupRolleWatcher();
  setupWatchers();

  function closeModifyRolleDeleteDialog(): void {
    if (bulkOperationStore.currentOperation) {
      bulkOperationStore.resetState();
    }
    showModifyRolleDialog.value = false;
    personenkontextStore.errorCode = '';
    emit('update:isDialogVisible', false);
  }

  function handleFieldReset(field: string): void {
    if (field === 'selectedRolle') {
      formContext.resetField('selectedRolle');
    }
  }

  function handleKlasseForRadio(selectedKlasse: Organisation | undefined): void {
    selectedKlasseForRadio.value = selectedKlasse?.id;
  }

  // Creates a new Personenkontext for an array of Person IDs. For each processed ID the progress bar will increment according to the total number of items to process
  async function handleModifyRolle(personIDs: string[]): Promise<void> {
    const befristungDate: string | undefined = selectedBefristung.value
      ? selectedBefristung.value
      : calculatedBefristung.value;

    // Format the date in ISO 8601 format if it exists
    const formattedBefristung: string | undefined = befristungDate ? formatDateToISO(befristungDate) : undefined;

    await bulkOperationStore.bulkModifyPersonenRolle(
      personIDs,
      selectedOrganisation.value!.id,
      selectedRolle.value!.value,
      formattedBefristung,
      requiresNewKlasse.value ? selectedKlasseForRadio.value : undefined,
    );

    if (bulkOperationStore.currentOperation?.errors && bulkOperationStore.currentOperation.errors.size > 0) {
      showErrorDialog.value = true;
    }

    if (bulkOperationStore.currentOperation?.errors?.size) {
      showErrorDialog.value = true;
    } else {
      emit('update:getUebersichten');
    }
  }

  const onSubmitModifyRolle: (e?: Event) => Promise<Promise<void> | undefined> = formContext.handleSubmit(async () => {
    const personIDs: string[] = [...props.selectedPersonen.keys()];
    await handleModifyRolle(personIDs);
  });
</script>

<template>
  <v-dialog
    v-model="showModifyRolleDialog"
    :capture-focus="false"
    persistent
  >
    <LayoutCard
      data-testid="rolle-modify-layout-card"
      :closable="false"
      :header="t('admin.rolle.assignRolle')"
      @on-close-clicked="closeModifyRolleDeleteDialog()"
    >
      <v-form
        data-testid="rolle-assign-form"
        @submit="onSubmitModifyRolle"
      >
        <v-container>
          <!-- Form Component -->
          <template v-if="bulkOperationStore.currentOperation?.progress === 0">
            <PersonenkontextCreate
              ref="personenkontext-create"
              v-model:selected-organisation="selectedOrganisation"
              v-model:selected-rolle="selectedRolle"
              v-model:selected-klassen-option="selectedKlassenOption"
              :operation-context="OperationContext.PERSON_BEARBEITEN"
              :organisation-search-permission="RollenSystemRecht.PersonenVerwalten"
              :show-headline="false"
              :rollen="rollen"
              :selected-organisation-props="selectedOrganisationProps"
              :selected-rolle-props="selectedRolleProps"
              :selected-klassen-option-props="selectedKlassenOptionProps"
              :selected-klasse-for-radio-props="selectedKlasseForRadioProps"
              :rolle-dialog-mode="RolleDialogMode.MODIFY"
              :befristung-input-props="{
                befristungProps: selectedBefristungProps,
                befristungOptionProps: selectedBefristungOptionProps,
                isUnbefristetDisabled: isBefristungRequired,
                isBefristungRequired,
                nextSchuljahresende: getNextSchuljahresende(),
                befristung: selectedBefristung,
                befristungOption: selectedBefristungOption,
              }"
              @update:befristung="handleBefristungUpdate($event)"
              @update:calculated-befristung-option="handleBefristungOptionUpdate($event)"
              @update:selectedKlasseForRadio="handleKlasseForRadio($event)"
              @fieldReset="handleFieldReset($event)"
            />

            <v-row
              v-if="showKopersHint"
              class="text-body bold px-md-16"
              data-testid="no-kopersnr-information"
            >
              <v-col
                offset="2"
                cols="10"
              >
                <p>
                  {{ t('admin.person.bulkRolleModify.noKopersNrInfoText') }}
                </p>
              </v-col>
            </v-row>
            <v-row
              v-if="showKlasseHint"
              class="text-body bold px-md-16"
              data-testid="modify-Rolle-hint"
            >
              <v-col
                offset="2"
                cols="10"
              >
                <p v-if="selectedKlassenOption === KlassenOption.KEEP_KLASSE">
                  {{ t('admin.person.bulkRolleModify.keepKlasseHint') }}
                </p>
                <p v-else-if="selectedKlassenOption === KlassenOption.SELECT_NEW_KLASSE">
                  {{ t('admin.person.bulkRolleModify.newKlasseHint') }}
                </p>
              </v-col>
            </v-row>
          </template>

          <!-- Progress Bar -->
          <div
            v-if="bulkOperationStore.currentOperation && bulkOperationStore.currentOperation?.progress > 0"
            class="mt-4"
          >
            <v-container v-if="successMessage">
              <v-row class="justify-center">
                <v-col cols="auto">
                  <v-icon
                    small
                    color="#1EAE9C"
                    icon="mdi-check-circle"
                  />
                </v-col>
              </v-row>
              <p class="mt-2 text-center">
                {{ successMessage }}
              </p>
            </v-container>
            <v-row
              class="align-center justify-center"
              v-if="bulkOperationStore.currentOperation?.progress < 100"
            >
              <v-col cols="auto">
                <v-icon
                  aria-hidden="true"
                  class="mr-2"
                  icon="mdi-alert-circle-outline"
                  size="small"
                />
                <span class="subtitle-2">
                  {{ t('admin.doNotCloseBrowserNotice') }}
                </span>
              </v-col>
            </v-row>
            <v-progress-linear
              class="mt-5"
              :model-value="bulkOperationStore.currentOperation?.progress"
              color="primary"
              height="25"
            >
              <template #default="{ value }">
                <strong class="text-white">{{ Math.ceil(value) }}%</strong>
              </template>
            </v-progress-linear>
          </div>
        </v-container>

        <v-card-actions class="justify-center">
          <!-- Action Buttons -->
          <v-row
            v-if="bulkOperationStore.currentOperation?.progress === 0"
            class="py-3 px-2 justify-center"
          >
            <v-spacer class="hidden-sm-and-down" />

            <v-col
              cols="12"
              sm="6"
              md="auto"
            >
              <v-btn
                :block="mdAndDown"
                class="secondary"
                data-testid="rolle-modify-discard-button"
                @click="closeModifyRolleDeleteDialog"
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
                type="submit"
                class="primary"
                :disabled="!canSubmit"
                data-testid="rolle-modify-submit-button"
              >
                {{ t('admin.rolle.assignRolle') }}
              </v-btn>
            </v-col>
          </v-row>

          <v-row
            v-if="bulkOperationStore.currentOperation?.progress === 100"
            class="py-3 px-2 justify-center"
          >
            <v-col
              cols="12"
              sm="6"
              md="auto"
            >
              <v-btn
                :block="mdAndDown"
                class="primary"
                data-testid="rolle-modify-close-button"
                @click="closeModifyRolleDeleteDialog"
              >
                {{ t('close') }}
              </v-btn>
            </v-col>
          </v-row>
        </v-card-actions>
      </v-form>
    </LayoutCard>
  </v-dialog>

  <!-- Error Dialog -->
  <template v-if="showErrorDialog">
    <PersonBulkError
      :bulk-operation-name="t('admin.rolle.assignRolle')"
      :is-dialog-visible="showErrorDialog"
      :errors="bulkErrorList"
      @update:is-dialog-visible="
        (val: boolean) => {
          showErrorDialog = val;
          if (!val) {
            closeModifyRolleDeleteDialog();
          }
        }
      "
    />
  </template>
</template>

<script setup lang="ts">
  import KopersInput from '@/components/admin/personen/KopersInput.vue';
  import PersonenkontextCreate from '@/components/admin/personen/PersonenkontextCreate.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import FormRow from '@/components/form/FormRow.vue';
  import FormWrapper from '@/components/form/FormWrapper.vue';
  import type { Organisation } from '@/stores/OrganisationStore';
  import { OperationContext } from '@/stores/PersonenkontextStore';
  import { RollenMerkmal, type RollenSystemRecht, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
  import { type BefristungUtilsType, isBefristungspflichtRolle, useBefristungUtils } from '@/utils/befristung';
  import { getNextSchuljahresende } from '@/utils/date';
  import { personCreationValidation, type PersonCreationValues } from '@/utils/personCreationValidation';
  import { type BaseFieldProps, type FormContext, useForm } from 'vee-validate';
  import { computed, type ComputedRef, ref, type Ref, type ShallowRef, useTemplateRef, watch, watchEffect } from 'vue';
  import { type Composer, useI18n } from 'vue-i18n';
  import { useDisplay } from 'vuetify';

  type Props = {
    createButtonLabel: string;
    discardButtonLabel: string;
    organisationSearchPermission: RollenSystemRecht;
    rollenSearchPermission?: RollenSystemRecht;
    rollen: TranslatedRolleWithAttrs[];
    hideActions: boolean;
    loading: boolean;
    onDiscard: () => Promise<void>;
    onSave: (values: PersonCreationValues) => Promise<void>;
    confirmUnsavedChanges: () => void;
  };
  const props: Props = defineProps<Props>();
  const showUnsavedChangesDialog: Ref<boolean> = defineModel('showUnsavedChangesDialog', { required: true });
  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();
  const hasNoKopersNr: Ref<boolean | undefined> = ref(false);
  const showNoKopersNrConfirmationDialog: Ref<boolean> = ref(false);
  const isUnbefristetButtonDisabled: Ref<boolean> = ref(false);
  const calculatedBefristung: Ref<string | undefined> = ref();
  const klasse: Ref<Organisation | undefined> = ref();
  const contextFields: Readonly<ShallowRef<{ isOrganisationAutoselected: boolean } | null>> =
    useTemplateRef('context-fields');

  type FormValues = {
    selectedOrganisation: Organisation;
    selectedRollen: TranslatedRolleWithAttrs[];
    selectedVorname: string;
    selectedFamilienname: string;
    selectedKlasse?: string;
    selectedBefristung?: string;
    selectedBefristungOption?: string;
    selectedKopersNr?: string;
  };
  type FieldProps = BaseFieldProps & { error: boolean; 'error-messages': string[] };
  const form: FormContext<FormValues> = useForm<FormValues>({
    validationSchema: personCreationValidation(t, (): boolean | undefined => hasNoKopersNr.value),
  });
  function fieldConfig(state: { errors: string[] }): { props: { error: boolean; 'error-messages': string[] } } {
    return { props: { error: !!state.errors.length, 'error-messages': state.errors } };
  }

  const [selectedOrganisation, organisationProps]: [Ref<Organisation>, Ref<FieldProps>] = form.defineField(
    'selectedOrganisation',
    fieldConfig,
  );
  const [selectedRollen, rollenProps]: [Ref<TranslatedRolleWithAttrs[]>, Ref<FieldProps>] = form.defineField(
    'selectedRollen',
    fieldConfig,
  );
  const [vorname, vornameProps]: [Ref<string>, Ref<FieldProps>] = form.defineField('selectedVorname', fieldConfig);
  const [familienname, familiennameProps]: [Ref<string>, Ref<FieldProps>] = form.defineField(
    'selectedFamilienname',
    fieldConfig,
  );
  const [selectedKlasse, klasseProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedKlasse',
    fieldConfig,
  );
  const [selectedBefristung, befristungProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedBefristung',
    fieldConfig,
  );
  const [selectedBefristungOption, befristungOptionProps]: [Ref<string | undefined>, Ref<FieldProps>] =
    form.defineField('selectedBefristungOption', fieldConfig);
  const [selectedKopersNr, kopersNrProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedKopersNr',
    fieldConfig,
  );
  const {
    handleBefristungUpdate,
    handleBefristungOptionUpdate,
    setupWatchers,
    setupRolleWatcher,
  }: BefristungUtilsType = useBefristungUtils({
    formContext: form,
    selectedBefristung,
    selectedBefristungOption,
    calculatedBefristung,
    selectedRollen,
  });
  setupWatchers();
  setupRolleWatcher();

  const showKopersInput: ComputedRef<boolean> = computed(
    (): boolean =>
      !!selectedOrganisation.value &&
      !!selectedRollen.value?.some(
        (rolle: TranslatedRolleWithAttrs): boolean => !!rolle.merkmale?.includes(RollenMerkmal.KopersPflicht),
      ),
  );
  const canSubmit: ComputedRef<boolean> = computed(
    (): boolean => form.meta.value.valid && form.meta.value.dirty && !form.isSubmitting.value,
  );
  watch(showKopersInput, (visible: boolean): void => {
    if (!visible) {
      selectedKopersNr.value = undefined;
      hasNoKopersNr.value = false;
    }
  });
  watch(hasNoKopersNr, (value: boolean | undefined): void => {
    if (value) {
      showNoKopersNrConfirmationDialog.value = true;
    }
    void form.validate({ mode: 'validated-only' });
  });
  watchEffect(async (): Promise<void> => {
    isUnbefristetButtonDisabled.value = await isBefristungspflichtRolle(selectedRollen.value);
  });

  function setKlasse(value: Organisation | undefined): void {
    klasse.value = value;
    selectedKlasse.value = value?.id;
  }

  function resetField(field: string): void {
    if (field === 'selectedRollen') {
      form.resetField(field);
    } else if (field === 'selectedKlasse') {
      setKlasse(undefined);
    }
  }

  function isDirty(): boolean {
    return (
      (!contextFields.value?.isOrganisationAutoselected && form.isFieldDirty('selectedOrganisation')) ||
      form.isFieldDirty('selectedRollen') ||
      form.isFieldDirty('selectedKlasse') ||
      form.isFieldDirty('selectedKopersNr') ||
      form.isFieldDirty('selectedVorname') ||
      form.isFieldDirty('selectedFamilienname') ||
      form.isFieldDirty('selectedBefristung')
    );
  }

  function reset(): void {
    form.resetForm();
    klasse.value = undefined;
    hasNoKopersNr.value = false;
  }

  const onSubmit: (event?: Event) => Promise<Promise<void> | undefined> = form.handleSubmit(
    async (values: FormValues): Promise<void> => {
      await props.onSave({
        organisation: values.selectedOrganisation,
        rollen: values.selectedRollen,
        vorname: values.selectedVorname,
        familienname: values.selectedFamilienname,
        klasse: values.selectedKlasse ? klasse.value : undefined,
        personalnummer: values.selectedKopersNr,
        befristung: values.selectedBefristung || calculatedBefristung.value,
      });
    },
  );
  defineExpose({ isDirty, reset });
</script>

<template>
  <FormWrapper
    id="person-creation-form"
    :can-commit="canSubmit"
    :confirm-unsaved-changes-action="props.confirmUnsavedChanges"
    :create-button-label="props.createButtonLabel"
    :discard-button-label="props.discardButtonLabel"
    :hide-actions="props.hideActions"
    :is-loading="props.loading"
    :on-discard="props.onDiscard"
    :on-submit="onSubmit"
    :show-unsaved-changes-dialog="showUnsavedChangesDialog"
    @on-show-dialog-change="(value?: boolean) => (showUnsavedChangesDialog = value || false)"
  >
    <slot />
    <template v-if="!props.hideActions">
      <PersonenkontextCreate
        ref="context-fields"
        v-model:selected-organisation="selectedOrganisation"
        v-model:selected-rollen="selectedRollen"
        :operation-context="OperationContext.PERSON_ANLEGEN"
        :allow-multiple-rollen="true"
        :organisation-search-permission="props.organisationSearchPermission"
        :rollen-search-permission="props.rollenSearchPermission"
        :rollenart-for-person="selectedRollen?.[0]?.rollenart"
        :show-headline="true"
        :rollen="props.rollen"
        :selected-organisation-props="organisationProps"
        :selected-rollen-props="rollenProps"
        :selected-klasse-props="klasseProps"
        :befristung-input-props="{
          befristungProps,
          befristungOptionProps,
          isUnbefristetDisabled: isUnbefristetButtonDisabled,
          isBefristungRequired: isUnbefristetButtonDisabled,
          nextSchuljahresende: getNextSchuljahresende(),
          befristung: selectedBefristung,
          befristungOption: selectedBefristungOption,
        }"
        @update:befristung="handleBefristungUpdate"
        @update:calculated-befristung-option="handleBefristungOptionUpdate"
        @update:selected-klasse="setKlasse"
        @field-reset="resetField"
      />
      <div v-if="selectedOrganisation">
        <v-row>
          <h3
            class="headline-3"
            data-testid="personal-info-headline"
          >
            3. {{ $t('admin.person.personalInfo') }}
          </h3>
        </v-row>
        <FormRow
          :error-label="vornameProps.error"
          label-for-id="vorname-input"
          :is-required="true"
          :label="$t('person.firstName')"
        >
          <v-text-field
            id="vorname-input"
            ref="vorname-input"
            v-bind="vornameProps"
            v-model="vorname"
            clearable
            data-testid="vorname-input"
            density="compact"
            :placeholder="$t('person.enterFirstName')"
            required="true"
            variant="outlined"
          />
        </FormRow>
        <FormRow
          :error-label="familiennameProps.error"
          label-for-id="familienname-input"
          :is-required="true"
          :label="$t('person.lastName')"
        >
          <v-text-field
            id="familienname-input"
            ref="familienname-input"
            v-bind="familiennameProps"
            v-model="familienname"
            clearable
            data-testid="familienname-input"
            density="compact"
            :placeholder="$t('person.enterLastName')"
            required="true"
            variant="outlined"
          />
        </FormRow>
        <KopersInput
          v-if="showKopersInput"
          v-model:selected-kopers-nr="selectedKopersNr"
          :has-no-kopers-nr="hasNoKopersNr"
          :selected-kopers-nr-props="kopersNrProps"
          @update:has-no-kopers-nr="hasNoKopersNr = $event"
        />
      </div>
    </template>
  </FormWrapper>

  <v-dialog
    v-model="showNoKopersNrConfirmationDialog"
    persistent
  >
    <LayoutCard
      v-if="showNoKopersNrConfirmationDialog"
      :closable="false"
      :header="t('admin.person.noKopersNr')"
    >
      <v-card-text>
        <v-container>
          <v-row class="text-body bold px-md-16">
            <v-col
              offset="1"
              cols="10"
            >
              <span data-testid="no-kopersnr-confirmation-text">
                {{ t('admin.person.noKopersNrConfirmationDialogMessage') }}
              </span>
            </v-col>
          </v-row>
        </v-container>
      </v-card-text>
      <v-card-actions class="justify-center">
        <v-row class="justify-center">
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-btn
              :block="mdAndDown"
              class="secondary"
              data-testid="cancel-no-kopersnr-button"
              @click.stop="
                showNoKopersNrConfirmationDialog = false;
                hasNoKopersNr = false;
              "
            >
              {{ t('cancel') }}
            </v-btn>
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-btn
              :block="mdAndDown"
              class="primary"
              data-testid="confirm-no-kopersnr-button"
              @click.stop="showNoKopersNrConfirmationDialog = false"
            >
              {{ t('proceed') }}
            </v-btn>
          </v-col>
        </v-row>
      </v-card-actions>
    </LayoutCard>
  </v-dialog>
</template>

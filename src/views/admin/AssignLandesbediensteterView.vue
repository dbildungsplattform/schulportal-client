<script setup lang="ts">
  import type { DBiamPersonenkontextResponse } from '@/api-client/generated';
  import KopersInput from '@/components/admin/personen/KopersInput.vue';
  import PersonenkontextCreate from '@/components/admin/personen/PersonenkontextCreate.vue';
  import SpshAlert from '@/components/alert/SpshAlert.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import FormRow from '@/components/form/FormRow.vue';
  import FormWrapper from '@/components/form/FormWrapper.vue';
  import type { Organisation } from '@/stores/OrganisationStore';
  import {
    OperationContext,
    usePersonenkontextStore,
    type PersonenkontextStore,
    type PersonenkontextUpdate,
  } from '@/stores/PersonenkontextStore';
  import { usePersonStore, type PersonLandesbediensteterSearchResponse, type PersonStore } from '@/stores/PersonStore';
  import {
    RollenSystemRecht,
    useRolleStore,
    type RollenArt,
    type RolleStore,
    type TranslatedRolleWithAttrs,
  } from '@/stores/RolleStore';
  import type { Zuordnung } from '@/stores/types/Zuordnung';
  import { isBefristungspflichtRolle, useBefristungUtils, type BefristungUtilsType } from '@/utils/befristung';
  import { formatDateToISO, getNextSchuljahresende } from '@/utils/date';
  import { getDisplayNameForOrg } from '@/utils/formatting';
  import { personCreationValidation } from '@/utils/personCreationValidation';
  import { useForm, type BaseFieldProps, type FormContext } from 'vee-validate';
  import {
    computed,
    onMounted,
    onUnmounted,
    ref,
    useTemplateRef,
    watch,
    watchEffect,
    type ComputedRef,
    type Ref,
    type ShallowRef,
  } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import { onBeforeRouteLeave, useRouter, type RouteLocationNormalized, type Router } from 'vue-router';
  import { useDisplay } from 'vuetify';

  const router: Router = useRouter();
  const i18n: Composer = useI18n({ useScope: 'global' });
  const { t }: Composer = i18n;
  const { mdAndDown, mdAndUp }: { mdAndDown: Ref<boolean>; mdAndUp: Ref<boolean> } = useDisplay();
  const personStore: PersonStore = usePersonStore();
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  const rolleStore: RolleStore = useRolleStore();
  const person: PersonLandesbediensteterSearchResponse | null = personStore.landesbediensteterToAssign;
  const searchPermission: RollenSystemRecht = RollenSystemRecht.LandesbediensteteSuchenUndHinzufuegen;
  const contextFields: Readonly<ShallowRef<{ isOrganisationAutoselected: boolean } | null>> =
    useTemplateRef('personenkontext-create');

  type FormValues = {
    selectedOrganisation?: Organisation;
    selectedRollen?: TranslatedRolleWithAttrs[];
    selectedKlasse?: string;
    selectedVorname?: string;
    selectedFamilienname?: string;
    selectedKopersNr?: string;
    selectedBefristung?: string;
    selectedBefristungOption?: string;
  };
  type Selection = { organisation: Organisation; rollen: TranslatedRolleWithAttrs[]; befristung?: string };
  const pending: Ref<Selection | undefined> = ref();
  const submitted: Ref<Selection | undefined> = ref();
  const hasNoKopersNr: Ref<boolean | undefined> = ref(false);
  const showNoKopersNrConfirmationDialog: Ref<boolean> = ref(false);
  const showUnsavedChangesDialog: Ref<boolean> = ref(false);
  const isUnbefristetDisabled: Ref<boolean> = ref(false);
  const saving: Ref<boolean> = ref(false);
  const calculatedBefristung: Ref<string | undefined> = ref();
  let finishNavigation: ((allow: boolean) => void) | undefined;

  const form: FormContext<FormValues> = useForm<FormValues>({
    validationSchema: personCreationValidation(t, (): boolean | undefined => hasNoKopersNr.value),
    initialValues: {
      selectedVorname: person?.vorname,
      selectedFamilienname: person?.familienname,
      selectedKopersNr: person?.personalnummer,
    },
  });
  type ErrorProps = { error: boolean; 'error-messages': string[] };
  type FieldProps = BaseFieldProps & ErrorProps;
  function fieldConfig({ errors }: { errors: string[] }): { props: ErrorProps } {
    return { props: { error: !!errors.length, 'error-messages': errors } };
  }
  const [organisation, organisationProps]: [Ref<Organisation | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedOrganisation',
    fieldConfig,
  );
  const [rollen, rollenProps]: [Ref<TranslatedRolleWithAttrs[] | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedRollen',
    fieldConfig,
  );
  const [, klasseProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField('selectedKlasse', fieldConfig);
  const [, vornameProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField('selectedVorname', fieldConfig);
  const [, familiennameProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedFamilienname',
    fieldConfig,
  );
  const [, kopersNrProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedKopersNr',
    fieldConfig,
  );
  const [selectedBefristung, befristungProps]: [Ref<string | undefined>, Ref<FieldProps>] = form.defineField(
    'selectedBefristung',
    fieldConfig,
  );
  const [selectedBefristungOption, befristungOptionProps]: [Ref<string | undefined>, Ref<FieldProps>] =
    form.defineField('selectedBefristungOption', fieldConfig);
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
    selectedRollen: rollen,
  });
  setupWatchers();
  setupRolleWatcher();

  const assignedZuordnungen: ComputedRef<Zuordnung[]> = computed((): Zuordnung[] =>
    person && personStore.personenuebersicht?.personId === person.id ? personStore.personenuebersicht.zuordnungen : [],
  );
  const rollenartForPerson: ComputedRef<RollenArt | undefined> = computed(
    (): RollenArt | undefined => assignedZuordnungen.value[0]?.rollenArt,
  );
  const availableRollen: ComputedRef<TranslatedRolleWithAttrs[]> = computed((): TranslatedRolleWithAttrs[] => {
    const assigned: Set<string> = new Set(
      assignedZuordnungen.value
        .filter((zuordnung: Zuordnung): boolean => zuordnung.sskId === organisation.value?.id)
        .map((zuordnung: Zuordnung): string => zuordnung.rolleId),
    );
    return rolleStore.rollenForPersonenkontextCreation.filter(
      (rolle: TranslatedRolleWithAttrs): boolean => !assigned.has(rolle.value),
    );
  });
  const stepUpRequired: ComputedRef<boolean> = computed((): boolean =>
    [personStore.errorCode, kontextStore.errorCode].includes('REQUIRED_STEP_UP_LEVEL_NOT_MET'),
  );
  const saveError: ComputedRef<boolean> = computed(
    (): boolean => !!kontextStore.errorCode && kontextStore.errorCode !== 'REQUIRED_STEP_UP_LEVEL_NOT_MET',
  );
  const blockingError: ComputedRef<boolean> = computed(
    (): boolean => stepUpRequired.value || !!personStore.errorCode || !!rolleStore.errorCode,
  );
  const canSubmit: ComputedRef<boolean> = computed(
    (): boolean =>
      !!person && !!organisation.value && !!rollen.value?.length && form.meta.value.valid && !form.isSubmitting.value,
  );
  const errorText: ComputedRef<string> = computed((): string => {
    if (kontextStore.errorCode && !saveError.value) {
      return t(`admin.personenkontext.errors.${kontextStore.errorCode}`);
    }
    if (rolleStore.errorCode) {
      return t(`admin.rolle.errors.${rolleStore.errorCode}`);
    }
    return '';
  });
  const errorTitle: ComputedRef<string> = computed((): string => {
    if (kontextStore.errorCode && !saveError.value) {
      return t(`admin.personenkontext.title.${kontextStore.errorCode}`);
    }
    return rolleStore.errorCode ? t(`admin.rolle.title.${rolleStore.errorCode}`) : t('admin.person.creationErrorTitle');
  });
  const confirmationText: ComputedRef<string> = computed((): string =>
    t('admin.person.stateEmployeeSearch.addPersonConfirmationMessage', {
      benutzername: person?.username,
      rollenname: pending.value?.rollen
        .map((rolle: TranslatedRolleWithAttrs): string => rolle.title)
        .filter(Boolean)
        .join(', '),
    }),
  );

  function translateWithFallback(key: string, fallback: string): string {
    return t(i18n.te(key) ? key : fallback);
  }

  const onSubmit: ReturnType<typeof form.handleSubmit> = form.handleSubmit((values: FormValues): void => {
    if (person && values.selectedOrganisation && values.selectedRollen?.length) {
      pending.value = {
        organisation: values.selectedOrganisation,
        rollen: values.selectedRollen,
        befristung: formatDateToISO(values.selectedBefristung || calculatedBefristung.value),
      };
    }
  });

  async function confirmAssignment(): Promise<void> {
    const selection: Selection | undefined = pending.value;
    pending.value = undefined;
    if (!person || !selection || saving.value) {
      return;
    }
    saving.value = true;
    try {
      await personStore.getPersonenuebersichtById(person.id);
      if (personStore.errorCode) {
        return;
      }
      submitted.value = selection;
      const updates: PersonenkontextUpdate[] = selection.rollen.map(
        (rolle: TranslatedRolleWithAttrs): PersonenkontextUpdate => ({
          organisationId: selection.organisation.id,
          rolleId: rolle.value,
          befristung: selection.befristung,
        }),
      );
      await kontextStore.zuordnenLandesbedienstete(updates, person.id, person.personalnummer);
      if (!kontextStore.errorCode) {
        form.resetForm();
      }
    } finally {
      saving.value = false;
    }
  }

  function clearErrors(): void {
    personStore.errorCode = '';
    kontextStore.errorCode = '';
    rolleStore.errorCode = '';
  }

  async function goToList(): Promise<void> {
    if (stepUpRequired.value) {
      form.resetForm();
    }
    await router.push({ name: 'person-management' });
  }

  async function goToSearch(): Promise<void> {
    const reload: boolean = stepUpRequired.value;
    if (reload) {
      form.resetForm();
    } else {
      clearErrors();
    }
    await router.push({ name: 'search-person-limited' });
    if (reload) {
      router.go(0);
    }
  }

  async function openDetails(): Promise<void> {
    const id: string | undefined = kontextStore.updatedPersonenkontexte?.dBiamPersonenkontextResponses[0]?.personId;
    if (id) {
      await router.push({ name: 'person-details', params: { id } });
    }
  }

  function isDirty(): boolean {
    return (
      !!person &&
      kontextStore.updatedPersonenkontexte === null &&
      ((!contextFields.value?.isOrganisationAutoselected && form.isFieldDirty('selectedOrganisation')) ||
        form.isFieldDirty('selectedRollen') ||
        form.isFieldDirty('selectedKlasse') ||
        form.isFieldDirty('selectedBefristung'))
    );
  }

  function confirmDiscard(): void {
    clearErrors();
    finishNavigation?.(true);
  }

  function setDiscardDialog(value?: boolean): void {
    showUnsavedChangesDialog.value = !!value;
    if (!value) {
      finishNavigation?.(false);
    }
  }

  function preventUnload(event: BeforeUnloadEvent): void {
    if (isDirty()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  onBeforeRouteLeave((_to: RouteLocationNormalized, _from: RouteLocationNormalized): boolean | Promise<boolean> => {
    if (!isDirty()) {
      return true;
    }
    showUnsavedChangesDialog.value = true;
    return new Promise((resolve: (allow: boolean) => void): void => {
      finishNavigation = (allow: boolean): void => {
        finishNavigation = undefined;
        showUnsavedChangesDialog.value = false;
        resolve(allow);
      };
    });
  });

  watch(hasNoKopersNr, (value: boolean | undefined): void => {
    if (value) {
      showNoKopersNrConfirmationDialog.value = true;
    }
    void form.validate({ mode: 'validated-only' });
  });
  watchEffect(async (): Promise<void> => {
    isUnbefristetDisabled.value = await isBefristungspflichtRolle(rollen.value);
  });
  onMounted(async (): Promise<void> => {
    personStore.errorCode = '';
    kontextStore.updatedPersonenkontexte = null;
    window.addEventListener('beforeunload', preventUnload);
    if (person) {
      await personStore.getPersonenuebersichtById(person.id);
    }
  });
  onUnmounted((): void => {
    personStore.setLandesbediensteterToAssign(null);
    kontextStore.updatedPersonenkontexte = null;
    window.removeEventListener('beforeunload', preventUnload);
  });

  const committedContexts: ComputedRef<DBiamPersonenkontextResponse[]> = computed(
    (): DBiamPersonenkontextResponse[] =>
      kontextStore.updatedPersonenkontexte?.dBiamPersonenkontextResponses.filter(
        (context: DBiamPersonenkontextResponse): boolean =>
          context.organisationId === submitted.value?.organisation.id &&
          !!submitted.value?.rollen.some((rolle: TranslatedRolleWithAttrs): boolean => rolle.value === context.rolleId),
      ) ?? [],
  );
  const expiryLabel: ComputedRef<string> = computed((): string => {
    const expiry: string | null | undefined = committedContexts.value[0]?.befristung;
    if (!expiry) {
      return t('admin.befristung.unlimitedLower');
    }
    const date: Date = new Date(expiry);
    if (date.getTimezoneOffset() === -120) {
      date.setDate(date.getDate() - 1);
    }
    return date.toLocaleDateString('de-DE');
  });
  type ResultRow = { id: string; label: string; value?: string };
  const resultRows: ComputedRef<ResultRow[]> = computed((): ResultRow[] => [
    { id: 'vorname', label: t('person.firstName'), value: person?.vorname },
    { id: 'familienname', label: t('person.lastName'), value: person?.familienname },
    { id: 'personalnummer', label: t('person.kopersNr'), value: person?.personalnummer },
    { id: 'username', label: t('person.userName'), value: person?.username },
    {
      id: 'organisation',
      label: t('admin.organisation.organisation'),
      value:
        submitted.value && committedContexts.value.length ? getDisplayNameForOrg(submitted.value.organisation) : '',
    },
    {
      id: 'rolle',
      label: t('admin.rolle.rolle'),
      value: committedContexts.value
        .map(
          (context: DBiamPersonenkontextResponse): string =>
            submitted.value?.rollen.find((rolle: TranslatedRolleWithAttrs): boolean => rolle.value === context.rolleId)
              ?.title ?? '',
        )
        .join(', '),
    },
    { id: 'befristung', label: t('admin.befristung.befristung'), value: expiryLabel.value },
  ]);
</script>

<template>
  <div class="admin">
    <h1
      class="text-center headline"
      data-testid="admin-headline"
    >
      {{ t('admin.person.stateEmployeeSearch.searchAndAdd') }}
    </h1>
    <LayoutCard
      :closable="!blockingError"
      :header="t('admin.person.stateEmployeeSearch.addStateEmployee')"
      headline-test-id="add-state-employee-headline"
      :padded="true"
      :show-close-text="true"
      @on-close-clicked="goToList"
    >
      <FormWrapper
        v-if="!kontextStore.updatedPersonenkontexte"
        id="person-creation-form"
        :can-commit="canSubmit"
        :confirm-unsaved-changes-action="confirmDiscard"
        :create-button-label="t('admin.person.stateEmployeeSearch.addStateEmployee')"
        :discard-button-label="t('cancel')"
        :hide-actions="blockingError"
        :is-loading="saving || kontextStore.loading || personStore.loading"
        :on-discard="goToList"
        :on-submit="onSubmit"
        :show-unsaved-changes-dialog="showUnsavedChangesDialog"
        @on-show-dialog-change="setDiscardDialog"
      >
        <SpshAlert
          :model-value="blockingError"
          type="error"
          :closable="false"
          :text="errorText"
          :show-button="true"
          :button-text="t('admin.person.backToCreatePerson')"
          :button-action="goToSearch"
          :title="errorTitle"
        />
        <template v-if="!blockingError">
          <SpshAlert
            v-if="!person"
            :model-value="true"
            type="warning"
            :title="t('admin.person.stateEmployeeSearch.searchStateEmployee')"
            :text="t('admin.person.stateEmployeeSearch.noPersonSelected')"
            data-test-id-prefix="missing-state-employee"
          >
            <template #button>
              <v-btn
                class="primary"
                type="button"
                data-testid="missing-state-employee-alert-button"
                @click.stop="goToSearch"
              >
                {{ t('admin.person.stateEmployeeSearch.searchStateEmployee') }}
              </v-btn>
            </template>
          </SpshAlert>
          <SpshAlert
            :model-value="saveError"
            type="error"
            data-test-id-prefix="person-creation-save-error"
            :text="
              translateWithFallback(
                `admin.personenkontext.errors.${kontextStore.errorCode}`,
                'admin.person.creationErrorText',
              )
            "
            :title="
              translateWithFallback(
                `admin.personenkontext.title.${kontextStore.errorCode}`,
                'admin.person.assignmentErrorTitle',
              )
            "
          />
          <v-row>
            <h3
              class="headline-3"
              data-testid="personal-info-headline"
            >
              1. {{ t('admin.person.personalInfo') }}
            </h3>
          </v-row>
          <FormRow
            :error-label="vornameProps.error"
            label-for-id="add-person-vorname-input"
            :is-required="true"
            :label="t('person.firstName')"
          >
            <v-text-field
              id="add-person-vorname-input"
              v-bind="vornameProps"
              :model-value="person?.vorname"
              clearable
              data-testid="add-person-vorname-input"
              density="compact"
              disabled
              :placeholder="t('person.enterFirstName')"
              required
              variant="outlined"
            />
          </FormRow>
          <FormRow
            :error-label="familiennameProps.error"
            label-for-id="add-person-familienname-input"
            :is-required="true"
            :label="t('person.lastName')"
          >
            <v-text-field
              id="add-person-familienname-input"
              v-bind="familiennameProps"
              :model-value="person?.familienname"
              clearable
              data-testid="add-person-familienname-input"
              density="compact"
              disabled
              :placeholder="t('person.enterLastName')"
              required
              variant="outlined"
            />
          </FormRow>
          <KopersInput
            :selected-kopers-nr="person?.personalnummer"
            :is-disabled="true"
            :has-no-kopers-nr="hasNoKopersNr"
            :selected-kopers-nr-props="kopersNrProps"
            @update:has-no-kopers-nr="hasNoKopersNr = $event"
          />
          <PersonenkontextCreate
            ref="personenkontext-create"
            v-model:selected-organisation="organisation"
            v-model:selected-rollen="rollen"
            :operation-context="OperationContext.LANDESBEDIENSTETEN_KONTEXT_ERWEITERN"
            :organisation-search-permission="searchPermission"
            :existing-zuordnungen="assignedZuordnungen"
            :allow-multiple-rollen="true"
            :rollenart-for-person="rollenartForPerson"
            :show-headline="true"
            :rollen="availableRollen"
            :selected-organisation-props="organisationProps"
            :selected-rollen-props="rollenProps"
            :selected-klasse-props="klasseProps"
            :befristung-input-props="{
              befristungProps,
              befristungOptionProps,
              isUnbefristetDisabled,
              isBefristungRequired: isUnbefristetDisabled,
              nextSchuljahresende: getNextSchuljahresende(),
              befristung: selectedBefristung,
              befristungOption: selectedBefristungOption,
            }"
            :headline-numbers="{ org: '2.', rolle: '3.', befristung: '4.' }"
            @update:befristung="handleBefristungUpdate"
            @update:calculated-befristung-option="handleBefristungOptionUpdate"
            @update:selected-klasse="form.setFieldValue('selectedKlasse', $event?.id)"
            @field-reset="
              (field) => {
                if (field === 'selectedRollen' || field === 'selectedKlasse') {
                  form.resetField(field);
                }
              }
            "
          />
        </template>
      </FormWrapper>
      <v-container v-else-if="!blockingError">
        <v-row class="justify-center">
          <v-col
            class="subtitle-1"
            cols="auto"
          >
            <span data-testid="state-employee-success-text">
              {{ t('admin.person.addedSuccessfully', { firstname: person?.vorname, lastname: person?.familienname }) }}
            </span>
          </v-col>
        </v-row>
        <v-row class="justify-center">
          <v-col cols="auto">
            <v-icon
              aria-hidden="true"
              color="#1EAE9C"
              data-testid="state-employee-success-icon"
              icon="mdi-check-circle"
              small
            />
          </v-col>
        </v-row>
        <v-row class="justify-center">
          <v-col
            class="subtitle-2"
            cols="auto"
            data-testid="following-data-added-text"
            >{{ t('admin.followingDataCreated') }}</v-col
          >
        </v-row>
        <v-row
          v-for="row in resultRows"
          :key="row.id"
        >
          <v-col
            class="text-body bold text-right"
            :data-testid="`added-state-employee-${row.id}-label`"
            >{{ row.label }}:</v-col
          >
          <v-col class="text-body"
            ><span :data-testid="`added-state-employee-${row.id}`">{{ row.value }}</span></v-col
          >
        </v-row>
        <v-divider
          class="border-opacity-100 rounded my-6"
          color="#E5EAF0"
          thickness="6"
        />
        <v-row class="justify-end">
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              class="secondary"
              data-testid="go-to-details-button"
              :block="mdAndDown"
              @click.stop="openDetails"
              >{{ t('nav.toDetails') }}</v-btn
            >
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              class="secondary"
              data-testid="back-to-list-button"
              :block="mdAndDown"
              @click.stop="goToList"
              >{{ t('nav.backToList') }}</v-btn
            >
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="auto"
          >
            <v-btn
              class="primary button"
              :class="{ big: mdAndUp }"
              data-testid="search-another-state-employee-button"
              :block="mdAndDown"
              @click.stop="goToSearch"
            >
              {{ t('admin.person.stateEmployeeSearch.searchAnotherStateEmployee') }}
            </v-btn>
          </v-col>
        </v-row>
      </v-container>
    </LayoutCard>

    <v-dialog
      :model-value="!!pending"
      persistent
    >
      <LayoutCard
        v-if="pending"
        :closable="false"
        :header="t('admin.person.stateEmployeeSearch.addStateEmployee')"
        headline-test-id="add-person-confirmation-dialog-headline"
      >
        <v-card-text>
          <v-container>
            <v-row class="text-body bold justify-center">
              <v-col class="text-center"
                ><span data-testid="add-person-confirmation-text">{{ confirmationText }}</span></v-col
              >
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
                data-testid="cancel-add-person-confirmation-button"
                @click.stop="pending = undefined"
                >{{ t('cancel') }}</v-btn
              >
            </v-col>
            <v-col
              class="text-center"
              cols="12"
              sm="6"
              md="auto"
            >
              <v-btn
                :block="mdAndDown"
                class="primary"
                data-testid="confirm-add-person-button"
                @click.stop="confirmAssignment"
                >{{ t('admin.person.stateEmployeeSearch.addStateEmployee') }}</v-btn
              >
            </v-col>
          </v-row>
        </v-card-actions>
      </LayoutCard>
    </v-dialog>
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
                ><span data-testid="no-kopersnr-confirmation-text">{{
                  t('admin.person.noKopersNrConfirmationDialogMessage')
                }}</span></v-col
              >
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
                >{{ t('cancel') }}</v-btn
              >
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
                >{{ t('proceed') }}</v-btn
              >
            </v-col>
          </v-row>
        </v-card-actions>
      </LayoutCard>
    </v-dialog>
  </div>
</template>

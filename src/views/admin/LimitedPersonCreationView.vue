<script setup lang="ts">
  import type { DbiamCreatePersonenkontextBodyParams } from '@/api-client/generated';
  import PersonCreationForm from '@/components/admin/personen/PersonCreationForm.vue';
  import PersonCreationResult from '@/components/admin/personen/PersonCreationResult.vue';
  import SpshAlert from '@/components/alert/SpshAlert.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
  import { usePersonStore, type CreatePersonBodyParams, type PersonStore } from '@/stores/PersonStore';
  import {
    RollenArt,
    RollenSystemRecht,
    useRolleStore,
    type RolleStore,
    type TranslatedRolleWithAttrs,
  } from '@/stores/RolleStore';
  import { formatDateToISO } from '@/utils/date';
  import type { PersonCreationValues } from '@/utils/personCreationValidation';
  import {
    computed,
    onMounted,
    onUnmounted,
    ref,
    useTemplateRef,
    type ComputedRef,
    type Ref,
    type ShallowRef,
  } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import {
    onBeforeRouteLeave,
    useRouter,
    type NavigationGuardNext,
    type RouteLocationNormalized,
    type Router,
  } from 'vue-router';

  const router: Router = useRouter();
  const i18n: Composer = useI18n({ useScope: 'global' });
  const { t }: Composer = i18n;
  const personStore: PersonStore = usePersonStore();
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  const rolleStore: RolleStore = useRolleStore();
  const searchPermission: RollenSystemRecht = RollenSystemRecht.EingeschraenktNeueBenutzerErstellen;
  type CreationForm = { isDirty: () => boolean; reset: () => void };
  const form: Readonly<ShallowRef<CreationForm | null>> = useTemplateRef('form');
  const submittedValues: Ref<PersonCreationValues | undefined> = ref();
  const showUnsavedChangesDialog: Ref<boolean> = ref(false);
  let blockedNext: NavigationGuardNext | undefined;

  const stepUpRequired: ComputedRef<boolean> = computed((): boolean =>
    [personStore.errorCode, kontextStore.errorCode].includes('REQUIRED_STEP_UP_LEVEL_NOT_MET'),
  );
  const saveFailed: ComputedRef<boolean> = computed(
    (): boolean => !!kontextStore.errorCode && kontextStore.errorCode !== 'REQUIRED_STEP_UP_LEVEL_NOT_MET',
  );
  const hasError: ComputedRef<boolean> = computed(
    (): boolean => (!!kontextStore.errorCode && !saveFailed.value) || !!rolleStore.errorCode || !!personStore.errorCode,
  );
  const errorText: ComputedRef<string> = computed((): string => {
    if (kontextStore.errorCode && !saveFailed.value) {
      return t(`admin.personenkontext.errors.${kontextStore.errorCode}`);
    }
    return rolleStore.errorCode ? t(`admin.rolle.errors.${rolleStore.errorCode}`) : '';
  });
  const errorTitle: ComputedRef<string> = computed((): string => {
    if (kontextStore.errorCode && !saveFailed.value) {
      return t(`admin.personenkontext.title.${kontextStore.errorCode}`);
    }
    if (rolleStore.errorCode) {
      return t(`admin.rolle.title.${rolleStore.errorCode}`);
    }
    return personStore.errorCode ? t('admin.person.creationErrorTitle') : '';
  });
  const saveErrorText: ComputedRef<string> = computed((): string => {
    const key: string = `admin.personenkontext.errors.${kontextStore.errorCode}`;
    return t(i18n.te(key) ? key : 'admin.person.creationErrorText');
  });
  const saveErrorTitle: ComputedRef<string> = computed((): string => {
    const key: string = `admin.personenkontext.title.${kontextStore.errorCode}`;
    return t(i18n.te(key) ? key : 'admin.person.creationErrorTitle');
  });

  function clearErrors(): void {
    personStore.errorCode = '';
    kontextStore.errorCode = '';
    rolleStore.errorCode = '';
  }

  async function save(values: PersonCreationValues): Promise<void> {
    kontextStore.errorCode = '';
    const organisationIds: string[] = [values.organisation.id];
    if (
      values.klasse &&
      values.rollen.some((rolle: TranslatedRolleWithAttrs): boolean => rolle.rollenart === RollenArt.Lern)
    ) {
      organisationIds.push(values.klasse.id);
    }
    const payload: CreatePersonBodyParams = {
      familienname: values.familienname,
      vorname: values.vorname,
      personalnummer: values.personalnummer,
      befristung: values.befristung ? formatDateToISO(values.befristung) : undefined,
      createPersonenkontexte: organisationIds.flatMap(
        (organisationId: string): DbiamCreatePersonenkontextBodyParams[] =>
          values.rollen.map(
            (rolle: TranslatedRolleWithAttrs): DbiamCreatePersonenkontextBodyParams => ({
              organisationId,
              rolleId: rolle.value,
            }),
          ),
      ),
    };
    submittedValues.value = values;
    await kontextStore.createPersonWithKontexte(payload);
  }

  async function navigateToPersonTable(): Promise<void> {
    if (stepUpRequired.value) {
      form.value?.reset();
    }
    await router.push({ name: 'person-management' });
  }

  async function navigateToPersonDetails(): Promise<void> {
    const id: string | undefined = kontextStore.createdPersonWithKontext?.person.id;
    if (id) {
      await router.push({ name: 'person-details', params: { id } });
    }
  }

  async function navigateBackToForm(): Promise<void> {
    if (stepUpRequired.value) {
      form.value?.reset();
      await router.push({ name: 'create-person-limited' });
      router.go(0);
    } else {
      clearErrors();
      await router.push({ name: 'create-person-limited' });
    }
  }

  async function createAnotherPerson(): Promise<void> {
    kontextStore.createdPersonWithKontext = null;
    submittedValues.value = undefined;
    await router.push({ name: 'create-person-limited' });
  }

  function confirmUnsavedChanges(): void {
    blockedNext?.();
    blockedNext = undefined;
    clearErrors();
  }

  function preventNavigation(event: BeforeUnloadEvent): void {
    if (form.value?.isDirty()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  onBeforeRouteLeave(
    (_to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext): void => {
      if (form.value?.isDirty()) {
        blockedNext = next;
        showUnsavedChangesDialog.value = true;
      } else {
        next();
      }
    },
  );

  onMounted((): void => {
    personStore.errorCode = '';
    kontextStore.createdPersonWithKontext = null;
    window.addEventListener('beforeunload', preventNavigation);
  });
  onUnmounted((): void => {
    kontextStore.createdPersonWithKontext = null;
    window.removeEventListener('beforeunload', preventNavigation);
  });
</script>

<template>
  <div class="admin">
    <h1
      class="text-center headline"
      data-testid="admin-headline"
    >
      {{ t('admin.person.stateEmployeeSearch.anotherPerson') }}
    </h1>
    <LayoutCard
      :closable="!hasError"
      :header="t('admin.person.stateEmployeeSearch.anotherPerson')"
      headline-test-id="add-another-state-employee-headline"
      :padded="true"
      :show-close-text="true"
      @on-close-clicked="navigateToPersonTable"
    >
      <PersonCreationForm
        v-if="!kontextStore.createdPersonWithKontext"
        ref="form"
        v-model:show-unsaved-changes-dialog="showUnsavedChangesDialog"
        :create-button-label="t('admin.person.stateEmployeeSearch.createPerson')"
        :discard-button-label="t('cancel')"
        :organisation-search-permission="searchPermission"
        :rollen-search-permission="searchPermission"
        :rollen="rolleStore.rollenForPersonenkontextCreation"
        :hide-actions="hasError"
        :loading="kontextStore.loading"
        :on-discard="navigateToPersonTable"
        :on-save="save"
        :confirm-unsaved-changes="confirmUnsavedChanges"
      >
        <SpshAlert
          :model-value="hasError"
          type="error"
          :closable="false"
          :text="errorText"
          :show-button="true"
          :button-text="t('admin.person.backToCreatePerson')"
          :button-action="navigateBackToForm"
          :title="errorTitle"
        />
        <SpshAlert
          v-if="!hasError"
          :model-value="saveFailed"
          type="error"
          data-test-id-prefix="person-creation-save-error"
          :text="saveErrorText"
          :title="saveErrorTitle"
        />
      </PersonCreationForm>
      <PersonCreationResult
        v-else-if="!hasError"
        :result="kontextStore.createdPersonWithKontext"
        :selection="submittedValues"
        :success-message="
          t('admin.person.createdSuccessfully', {
            firstname: kontextStore.createdPersonWithKontext.person.name.vorname,
            lastname: kontextStore.createdPersonWithKontext.person.name.familienname,
          })
        "
        :create-another-label="t('admin.person.stateEmployeeSearch.createAnotherPerson')"
        @details="navigateToPersonDetails"
        @back="navigateToPersonTable"
        @create-another="createAnotherPerson"
      />
    </LayoutCard>
  </div>
</template>

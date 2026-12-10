<script setup lang="ts">
  import PersonCreationForm from '@/components/admin/personen/PersonCreationForm.vue';
  import PersonCreationSucccessTemplate from '@/components/admin/personen/PersonCreationSucccessTemplate.vue';
  import SpshAlert from '@/components/alert/SpshAlert.vue';
  import LayoutCard from '@/components/cards/LayoutCard.vue';
  import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
  import { usePersonStore, type PersonStore } from '@/stores/PersonStore';
  import { useRolleStore, type RolleStore, type RollenSystemRecht } from '@/stores/RolleStore';
  import type { PersonCreationValues } from '@/utils/validationPerson';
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
  import { onBeforeRouteLeave, type NavigationGuardNext, type RouteLocationNormalized } from 'vue-router';

  type Props = {
    heading: string;
    headingTestId: string;
    createLabel: string;
    discardLabel: string;
    createAnotherLabel: string;
    successMessageKey: string;
    organisationSearchPermission: RollenSystemRecht;
    rollenSearchPermission?: RollenSystemRecht;
    savePerson: (values: PersonCreationValues) => Promise<void>;
    openList: () => Promise<void>;
    openDetails: (id: string) => Promise<void>;
    openForm: (reload?: boolean) => Promise<void>;
  };
  const props: Props = defineProps<Props>();
  const i18n: Composer = useI18n({ useScope: 'global' });
  const { t }: Composer = i18n;
  const personStore: PersonStore = usePersonStore();
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  const rolleStore: RolleStore = useRolleStore();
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
    submittedValues.value = values;
    await props.savePerson(values);
  }

  async function navigateToPersonTable(): Promise<void> {
    if (stepUpRequired.value) {
      form.value?.reset();
    }
    await props.openList();
  }

  async function navigateToPersonDetails(): Promise<void> {
    const id: string | undefined = kontextStore.createdPersonWithKontext?.person.id;
    if (id) {
      await props.openDetails(id);
    }
  }

  async function navigateBackToForm(): Promise<void> {
    if (stepUpRequired.value) {
      form.value?.reset();
    } else {
      clearErrors();
    }
    await props.openForm(stepUpRequired.value);
  }

  async function createAnotherPerson(): Promise<void> {
    kontextStore.createdPersonWithKontext = null;
    submittedValues.value = undefined;
    await props.openForm();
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
      {{ props.heading }}
    </h1>
    <LayoutCard
      :closable="!hasError"
      :header="props.heading"
      :headline-test-id="props.headingTestId"
      :padded="true"
      :show-close-text="true"
      @on-close-clicked="navigateToPersonTable"
    >
      <PersonCreationForm
        v-if="!kontextStore.createdPersonWithKontext"
        ref="form"
        v-model:show-unsaved-changes-dialog="showUnsavedChangesDialog"
        :create-button-label="props.createLabel"
        :discard-button-label="props.discardLabel"
        :organisation-search-permission="props.organisationSearchPermission"
        :rollen-search-permission="props.rollenSearchPermission"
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
      <PersonCreationSucccessTemplate
        v-else-if="!hasError"
        :result="kontextStore.createdPersonWithKontext"
        :selection="submittedValues"
        :success-message="
          t(props.successMessageKey, {
            firstname: kontextStore.createdPersonWithKontext.person.name.vorname,
            lastname: kontextStore.createdPersonWithKontext.person.name.familienname,
          })
        "
        :create-another-label="props.createAnotherLabel"
        @details="navigateToPersonDetails"
        @back="navigateToPersonTable"
        @create-another="createAnotherPerson"
      />
    </LayoutCard>
  </div>
</template>

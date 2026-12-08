<script setup lang="ts">
  import type { DBiamPersonenkontextResponse, DBiamPersonResponse } from '@/api-client/generated';
  import PasswordOutput from '@/components/form/PasswordOutput.vue';
  import { RollenArt, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
  import { getDisplayNameForOrg } from '@/utils/formatting';
  import type { PersonCreationValues } from '@/utils/personCreationValidation';
  import { isKopersRolle } from '@/utils/validationPersonenkontext';
  import { computed, type ComputedRef, type Ref } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import { useDisplay } from 'vuetify';

  type Props = {
    result: DBiamPersonResponse;
    selection?: PersonCreationValues;
    successMessage: string;
    createAnotherLabel: string;
  };
  const props: Props = defineProps<Props>();
  type Emits = {
    (event: 'details'): void;
    (event: 'back'): void;
    (event: 'createAnother'): void;
  };
  const emit: Emits = defineEmits<Emits>();
  const { t }: Composer = useI18n({ useScope: 'global' });
  const { mdAndDown }: { mdAndDown: Ref<boolean> } = useDisplay();
  const selectedRollen: ComputedRef<TranslatedRolleWithAttrs[]> = computed(
    (): TranslatedRolleWithAttrs[] => props.selection?.rollen ?? [],
  );
  const schoolContexts: ComputedRef<DBiamPersonenkontextResponse[]> = computed((): DBiamPersonenkontextResponse[] =>
    props.result.dBiamPersonenkontextResponses.filter(
      (context: DBiamPersonenkontextResponse): boolean =>
        context.organisationId === props.selection?.organisation.id &&
        selectedRollen.value.some((rolle: TranslatedRolleWithAttrs): boolean => rolle.value === context.rolleId),
    ),
  );
  const showKopersNr: ComputedRef<boolean> = computed((): boolean =>
    isKopersRolle(
      schoolContexts.value.map((context: DBiamPersonenkontextResponse): string => context.rolleId),
      selectedRollen.value,
    ),
  );
  const befristung: ComputedRef<string> = computed((): string => {
    const value: string | null | undefined = schoolContexts.value[0]?.befristung;
    if (!value) {
      return t('admin.befristung.unlimitedLower');
    }
    const date: Date = new Date(value);
    if (date.getTimezoneOffset() === -120) {
      date.setDate(date.getDate() - 1);
    }
    return date.toLocaleDateString('de-DE');
  });
  const klasseName: ComputedRef<string | undefined> = computed((): string | undefined => {
    const klasseId: string | undefined = props.selection?.klasse?.id;
    if (
      klasseId &&
      props.result.dBiamPersonenkontextResponses.some(
        (context: DBiamPersonenkontextResponse): boolean =>
          context.organisationId === klasseId &&
          selectedRollen.value.some(
            (rolle: TranslatedRolleWithAttrs): boolean =>
              rolle.value === context.rolleId && rolle.rollenart === RollenArt.Lern,
          ),
      )
    ) {
      return props.selection?.klasse?.name;
    }
    return undefined;
  });
  type Row = { id: string; label: string; value: string; highlight?: boolean };
  const identityRows: ComputedRef<Row[]> = computed((): Row[] => {
    const person: DBiamPersonResponse['person'] = props.result.person;
    return [
      { id: 'vorname', label: t('person.firstName'), value: person.name.vorname },
      { id: 'familienname', label: t('person.lastName'), value: person.name.familienname },
      ...(showKopersNr.value
        ? [
            {
              id: 'kopersnr',
              label: t('person.kopersNr'),
              value: person.personalnummer || t('missing'),
              highlight: !person.personalnummer,
            },
          ]
        : []),
      { id: 'username', label: t('person.userName'), value: person.username ?? '' },
    ];
  });
  const assignmentRows: ComputedRef<Row[]> = computed((): Row[] => [
    {
      id: 'organisation',
      label: t('admin.organisation.organisation'),
      value: props.selection && schoolContexts.value.length ? getDisplayNameForOrg(props.selection.organisation) : '',
    },
    {
      id: 'rolle',
      label: t('admin.rolle.rolle'),
      value: schoolContexts.value
        .map(
          (context: DBiamPersonenkontextResponse): string =>
            selectedRollen.value.find((rolle: TranslatedRolleWithAttrs): boolean => rolle.value === context.rolleId)
              ?.title ?? '',
        )
        .join(', '),
    },
    { id: 'befristung', label: t('admin.befristung.befristung'), value: befristung.value },
    ...(klasseName.value === undefined
      ? []
      : [{ id: 'klasse', label: t('admin.klasse.klasse'), value: klasseName.value }]),
  ]);
</script>

<template>
  <v-container>
    <v-row class="justify-center">
      <v-col
        class="subtitle-1"
        cols="auto"
      >
        <span data-testid="person-success-text">{{ props.successMessage }}</span>
      </v-col>
    </v-row>
    <v-row class="justify-center">
      <v-col cols="auto">
        <v-icon
          aria-hidden="true"
          color="#1EAE9C"
          data-testid="person-success-icon"
          icon="mdi-check-circle"
          small
        />
      </v-col>
    </v-row>
    <v-row class="justify-center">
      <v-col
        class="subtitle-2"
        cols="auto"
        data-testid="following-data-created-text"
      >
        {{ t('admin.followingDataCreated') }}
      </v-col>
    </v-row>
    <v-row
      v-for="row in identityRows"
      :key="row.id"
    >
      <v-col
        class="text-body bold text-right"
        :class="{ 'text-red': row.highlight }"
        :data-testid="`created-person-${row.id}-label`"
      >
        {{ row.label }}:
      </v-col>
      <v-col
        class="text-body"
        :class="{ 'text-red': row.highlight }"
      >
        <span :data-testid="`created-person-${row.id}`">{{ row.value }}</span>
      </v-col>
    </v-row>
    <v-row>
      <v-col
        class="text-body bold text-right pb-8"
        data-testid="created-person-start-password-label"
      >
        {{ t('admin.person.startPassword') }}:
      </v-col>
      <v-col class="text-body bold">
        <p class="mb-4">{{ t('admin.person.startPasswordInfo') }}</p>
        <PasswordOutput
          :show-print-icon="true"
          :password="props.result.person.startpasswort"
        />
      </v-col>
    </v-row>
    <v-row
      v-for="row in assignmentRows"
      :key="row.id"
    >
      <v-col
        class="text-body bold text-right"
        :data-testid="`created-person-${row.id}-label`"
      >
        {{ row.label }}:
      </v-col>
      <v-col class="text-body">
        <span :data-testid="`created-person-${row.id}`">{{ row.value }}</span>
      </v-col>
    </v-row>
    <v-divider
      class="border-opacity-100 rounded my-6"
      color="#E5EAEF"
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
          @click.stop="emit('details')"
        >
          {{ t('nav.toDetails') }}
        </v-btn>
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
          @click.stop="emit('back')"
        >
          {{ t('nav.backToList') }}
        </v-btn>
      </v-col>
      <v-col
        cols="12"
        sm="6"
        md="auto"
      >
        <v-btn
          class="primary button"
          data-testid="create-another-person-button"
          :block="mdAndDown"
          @click="emit('createAnother')"
        >
          {{ props.createAnotherLabel }}
        </v-btn>
      </v-col>
    </v-row>
  </v-container>
</template>

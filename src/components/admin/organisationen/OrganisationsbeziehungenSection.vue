<script setup lang="ts">
  import {
    SortFieldOrganisationsbeziehung,
    type OrganisationsbeziehungOrganisationResponse,
    type OrganisationsbeziehungWithOrganisationenResponse,
  } from '@/api-client/generated/api';
  import OrganisationRelationshipSelector from '@/components/admin/organisationen/OrganisationRelationshipSelector.vue';
  import ResultTable, { type Headers } from '@/components/admin/ResultTable.vue';
  import ScreenreaderOutput from '@/components/alert/ScreenreaderOutput.vue';
  import BulkErrorDialog from '@/components/dialog/BulkErrorDialog.vue';
  import OrganisationsbeziehungenFilter from '@/components/filter/OrganisationsbeziehungenFilter.vue';
  import BulkOperationProgress from '@/components/layout/BulkOperationProgress.vue';
  import DialogLayout from '@/components/layout/DialogLayout.vue';
  import ExpandableSection from '@/components/layout/ExpandableSection.vue';
  import PrimaryButton from '@/components/ui/PrimaryButton.vue';
  import SecondaryButton from '@/components/ui/SecondaryButton.vue';
  import { useBlockNavigationWhile } from '@/composables/useBlockNavigationWhile';
  import {
    useOrganisationsbeziehungStore,
    type OrganisationsbeziehungStore,
  } from '@/stores/OrganisationsbeziehungStore';
  import { useOrganisationStore, type OrganisationStore } from '@/stores/OrganisationStore';
  import { buildCSV, download } from '@/utils/file';
  import { SortOrder } from '@/utils/sorting';
  import { computed, onBeforeUnmount, ref, watch, type ComputedRef, type Ref } from 'vue';
  import { useI18n, type Composer } from 'vue-i18n';
  import { useDisplay } from 'vuetify';

  type Props = {
    headline: string;
    organisationId: string;
    showDienststellennummerColumn?: boolean;
  };
  const props: Props = withDefaults(defineProps<Props>(), { showDienststellennummerColumn: true });

  type BeziehungTableItem = {
    id: string;
    typ: string;
    andereOrganisationName: string;
    andereOrganisationDienststellennummer: string;
  };
  type RemovalError = { item: BeziehungTableItem; errorCode: string };

  const i18n: Composer = useI18n({ useScope: 'global' });
  const { t }: { t: Composer['t'] } = i18n;
  const { smAndDown }: { smAndDown: Ref<boolean> } = useDisplay();
  const organisationsbeziehungStore: OrganisationsbeziehungStore = useOrganisationsbeziehungStore();
  const organisationStore: OrganisationStore = useOrganisationStore();

  const isOpen: Ref<boolean> = ref(false);
  const showSelector: Ref<boolean> = ref(false);
  const selectedIds: Ref<string[]> = ref([]);
  const showRemoveConfirmation: Ref<boolean> = ref(false);
  const showRemovalErrors: Ref<boolean> = ref(false);
  const removalBatch: Ref<{ total: number; completed: number; errors: RemovalError[] } | null> = ref(null);
  const page: Ref<number> = ref(1);
  const perPage: Ref<number> = ref(30);
  const searchString: Ref<string> = ref('');
  const currentSort: Ref<{ key: string; order: 'asc' | 'desc' }> = ref({
    key: SortFieldOrganisationsbeziehung.Typ,
    order: SortOrder.Asc,
  });

  /* The header keys equal the sort fields of the endpoint. */
  const headers: ComputedRef<Headers> = computed(() => [
    { title: t('admin.organisation.beziehungen.typ'), key: SortFieldOrganisationsbeziehung.Typ, align: 'start' },
    {
      title: t('admin.organisation.beziehungen.name'),
      key: SortFieldOrganisationsbeziehung.AndereOrganisationName,
      align: 'start',
    },
    ...(props.showDienststellennummerColumn
      ? [
          {
            title: t('admin.organisation.beziehungen.dienststellennummer'),
            key: SortFieldOrganisationsbeziehung.AndereOrganisationDienststellennummer,
            align: 'start' as const,
          },
        ]
      : []),
  ]);

  function getRelatedOrganisation(
    beziehung: OrganisationsbeziehungWithOrganisationenResponse,
  ): OrganisationsbeziehungOrganisationResponse | undefined {
    if (beziehung.quelle.id === props.organisationId) {
      return beziehung.ziel;
    }
    if (beziehung.ziel.id === props.organisationId) {
      return beziehung.quelle;
    }
    return undefined;
  }

  const tableItems: ComputedRef<Array<BeziehungTableItem>> = computed(() =>
    organisationsbeziehungStore.beziehungen.flatMap(
      (beziehung: OrganisationsbeziehungWithOrganisationenResponse): Array<BeziehungTableItem> => {
        const related: OrganisationsbeziehungOrganisationResponse | undefined = getRelatedOrganisation(beziehung);
        if (!related) {
          return [];
        }
        return [
          {
            id: beziehung.id,
            typ: t(`admin.organisation.beziehungen.typen.${beziehung.typ}`),
            andereOrganisationName: related.name,
            andereOrganisationDienststellennummer: related.dienststellennummer ?? '---',
          },
        ];
      },
    ),
  );

  const selectedRelationships: ComputedRef<BeziehungTableItem[]> = computed(() =>
    tableItems.value.filter((item: BeziehungTableItem) => selectedIds.value.includes(item.id)),
  );

  const isRemoving: ComputedRef<boolean> = computed(
    () => removalBatch.value !== null && removalBatch.value.completed < removalBatch.value.total,
  );
  const removedCount: ComputedRef<number> = computed(() =>
    removalBatch.value ? removalBatch.value.completed - removalBatch.value.errors.length : 0,
  );

  useBlockNavigationWhile(isRemoving);

  async function fetchBeziehungen(): Promise<void> {
    showRemoveConfirmation.value = false;
    selectedIds.value = [];
    await organisationsbeziehungStore.loadBeziehungen(props.organisationId, {
      offset: (page.value - 1) * perPage.value,
      limit: perPage.value,
      searchString: searchString.value,
      sortField: currentSort.value.key as SortFieldOrganisationsbeziehung,
      sortOrder: currentSort.value.order as SortOrder,
    });
  }

  async function handlePageUpdate(newPage: number): Promise<void> {
    page.value = newPage;
    await fetchBeziehungen();
  }

  async function handleItemsPerPageUpdate(limit: number): Promise<void> {
    perPage.value = limit;
    page.value = 1;
    await fetchBeziehungen();
  }

  async function handleSearchFilter(filter: string): Promise<void> {
    if (filter === searchString.value) {
      return;
    }
    searchString.value = filter;
    page.value = 1;
    await fetchBeziehungen();
  }

  async function handleTableSorting(update: {
    sortField: string | undefined;
    sortOrder: 'asc' | 'desc';
  }): Promise<void> {
    if (!update.sortField) {
      return;
    }
    currentSort.value = { key: update.sortField, order: update.sortOrder };
    page.value = 1;
    await fetchBeziehungen();
  }

  async function handleRelationshipsUpdated(): Promise<void> {
    showSelector.value = false;
    page.value = 1;
    await fetchBeziehungen();
  }

  function openSelector(): void {
    selectedIds.value = [];
    showSelector.value = true;
  }

  async function removeRelationships(): Promise<void> {
    const relationships: BeziehungTableItem[] = selectedRelationships.value;
    if (!showRemoveConfirmation.value || removalBatch.value || organisationsbeziehungStore.loading) {
      return;
    }
    showRemoveConfirmation.value = false;
    if (relationships.length === 0) {
      return;
    }
    removalBatch.value = { total: relationships.length, completed: 0, errors: [] };
    const batch: NonNullable<typeof removalBatch.value> = removalBatch.value;
    for (const item of relationships) {
      // eslint-disable-next-line no-await-in-loop
      const errorCode: string | undefined = await organisationsbeziehungStore.deleteBeziehung(item.id);
      if (removalBatch.value !== batch) {
        return;
      }
      if (errorCode !== undefined) {
        batch.errors.push({ item, errorCode });
      }
      batch.completed++;
    }
    showRemovalErrors.value = batch.errors.length > 0;
  }

  async function finishRemoval(): Promise<void> {
    removalBatch.value = null;
    await handleRelationshipsUpdated();
  }

  function removalErrorLabel({ item }: RemovalError): string {
    return item.andereOrganisationDienststellennummer === '---'
      ? `${item.andereOrganisationName} (${item.typ})`
      : `${item.andereOrganisationDienststellennummer} ${item.andereOrganisationName} (${item.typ})`;
  }

  function removalErrorMessage({ errorCode }: RemovalError): string {
    const key: string = `admin.organisation.beziehungen.removalErrors.${errorCode}`;
    return i18n.te(key) ? t(key) : t('admin.organisation.beziehungen.removalErrors.DELETE_RELATIONSHIP_ERROR');
  }

  function csvOrganisationLabel(entry: RemovalError): string {
    const label: string = removalErrorLabel(entry);
    const prefix: string = /^[\s]*[=+\-@]/.test(label) ? "'" : '';
    return `"${prefix}${label.replaceAll('"', '""')}"`;
  }

  function downloadRemovalErrors(): void {
    const organisationHeader: string = t('admin.organisation.beziehungen.name');
    const errorHeader: string = t('admin.organisation.errorMessage');
    const content: string = buildCSV(
      [organisationHeader, errorHeader],
      (removalBatch.value?.errors ?? []).map(
        (entry: RemovalError): Record<string, string> => ({
          [organisationHeader]: csvOrganisationLabel(entry),
          [errorHeader]: removalErrorMessage(entry),
        }),
      ),
      t('admin.organisation.beziehungen.removalFailed'),
    );
    download('Fehler-Organisationsbeziehungen.csv', new Blob([content], { type: 'text/csv;charset=utf-8;' }));
  }

  watch(isOpen, async (open: boolean): Promise<void> => {
    if (open) {
      await fetchBeziehungen();
    }
  });

  onBeforeUnmount(() => {
    removalBatch.value = null;
    organisationStore.resetOrganisationRelationshipBatch();
    organisationsbeziehungStore.$reset();
  });
</script>

<template>
  <div data-testid="organisationsbeziehungen-section">
    <v-divider
      class="border-opacity-100 rounded my-6"
      color="#E5EAEF"
      thickness="6"
    ></v-divider>

    <ExpandableSection
      v-model="isOpen"
      :title="props.headline"
      :toggle-label="t('admin.organisation.beziehungen.toggle')"
      :disabled="removalBatch !== null"
      test-id-base="organisationsbeziehungen"
    >
      <template #default>
        <OrganisationRelationshipSelector
          v-if="showSelector"
          :organisation-id="props.organisationId"
          :show-component="showSelector"
          @update:show-component="showSelector = $event"
          @relationships-updated="handleRelationshipsUpdated"
        />
        <v-container v-else-if="removalBatch">
          <h3 class="subtitle-1 pb-4">{{ t('admin.organisation.beziehungen.remove') }}</h3>
          <ScreenreaderOutput
            class="d-block text-center bold mb-3"
            data-testid="organisationsbeziehungen-remove-failure"
            :visible="!isRemoving && removedCount === 0"
          >
            {{ !isRemoving && removedCount === 0 ? t('admin.organisation.beziehungen.removalFailed') : '' }}
          </ScreenreaderOutput>
          <BulkOperationProgress
            :title="t('admin.organisation.beziehungen.remove')"
            :is-running="isRemoving"
            :progress="Math.floor((removalBatch.completed * 100) / removalBatch.total)"
            :success-message="
              removedCount > 0 ? t('admin.organisation.beziehungen.removedSuccessfully', removedCount) : null
            "
            test-id-base="organisationsbeziehungen-remove"
            @finish="finishRemoval"
          />
          <BulkErrorDialog
            v-if="showRemovalErrors"
            v-model:is-dialog-visible="showRemovalErrors"
            :errors="removalBatch.errors"
            :error-to-display-text="removalErrorLabel"
            :error-to-alert-text="removalErrorMessage"
            :dialog-title="t('admin.organisation.beziehungen.remove')"
            :close-confirmation-text="t('admin.person.bulk.closeBulkErrorDialogConfirmationMessage')"
            test-id-base="organisationsbeziehungen-remove-errors"
            :download-button-text="t('admin.person.bulk.saveList')"
            :close-button-text="t('admin.person.bulk.closeList')"
            @download="downloadRemovalErrors"
          >
            <p
              v-if="removedCount > 0"
              class="text-body bold"
            >
              {{ t('admin.organisation.beziehungen.removedSuccessfully', removedCount) }}
            </p>
            <p class="text-body bold">{{ t('admin.organisation.beziehungen.removalFailed') }}</p>
          </BulkErrorDialog>
        </v-container>
        <template v-else>
          <v-row class="ma-3 justify-end">
            <v-col
              cols="12"
              md="auto"
            >
              <PrimaryButton
                v-bind="{ block: smAndDown }"
                data-testid="organisationsbeziehungen-add-button"
                @click="openSelector"
              >
                {{ t('admin.organisation.addRelationship') }}
              </PrimaryButton>
            </v-col>
          </v-row>
          <v-alert
            v-if="organisationsbeziehungStore.errorCode"
            class="my-3"
            data-testid="organisationsbeziehungen-error-alert"
            type="error"
            variant="outlined"
          >
            {{ t('admin.organisation.beziehungen.loadingErrorText') }}
          </v-alert>
          <template v-else>
            <OrganisationsbeziehungenFilter
              :initial-value="searchString"
              @on-apply-search-filter="handleSearchFilter"
            >
              <template #actions>
                <SecondaryButton
                  v-bind="{ disabled: selectedRelationships.length === 0 || organisationsbeziehungStore.loading }"
                  data-testid="organisationsbeziehungen-remove-button"
                  @click="showRemoveConfirmation = true"
                >
                  {{ t('admin.organisation.beziehungen.remove') }}
                </SecondaryButton>
                <ScreenreaderOutput
                  data-testid="organisationsbeziehungen-selection-count"
                  :visible="selectedRelationships.length > 0"
                >
                  {{ selectedRelationships.length }} {{ t('selected') }}
                </ScreenreaderOutput>
              </template>
            </OrganisationsbeziehungenFilter>
            <v-row class="ma-3">
              <v-col cols="12">
                <ResultTable
                  :current-page="page"
                  :current-sort="currentSort"
                  data-testid="organisationsbeziehungen-table"
                  :disable-row-click="true"
                  :headers="headers"
                  :items="tableItems"
                  :items-per-page="perPage"
                  item-value-path="id"
                  :loading="organisationsbeziehungStore.loading"
                  :model-value="selectedIds"
                  :no-data-text="t('admin.organisation.beziehungen.noDataFound')"
                  :total-items="organisationsbeziehungStore.total"
                  @on-items-per-page-update="handleItemsPerPageUpdate"
                  @on-page-update="handlePageUpdate"
                  @on-table-update="handleTableSorting"
                  @update:selected-rows="selectedIds = $event"
                >
                  <template #[`item.andereOrganisationName`]="{ item }">
                    <div
                      class="ellipsis-wrapper"
                      :title="item.andereOrganisationName"
                    >
                      {{ item.andereOrganisationName }}
                    </div>
                  </template>
                </ResultTable>
              </v-col>
            </v-row>
          </template>
        </template>
      </template>
    </ExpandableSection>
    <DialogLayout
      v-model="showRemoveConfirmation"
      title-id="organisationsbeziehungen-remove-confirmation-title"
    >
      <template #title>{{ t('admin.organisation.beziehungen.remove') }}</template>
      {{ t('admin.organisation.beziehungen.confirmRemoval') }}
      <template #actions>
        <SecondaryButton
          data-testid="organisationsbeziehungen-remove-cancel"
          @click="showRemoveConfirmation = false"
        >
          {{ t('cancel') }}
        </SecondaryButton>

        <PrimaryButton
          data-testid="organisationsbeziehungen-remove-confirm"
          @click="removeRelationships"
        >
          {{ t('proceed') }}
        </PrimaryButton>
      </template>
    </DialogLayout>
  </div>
</template>

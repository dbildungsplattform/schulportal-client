import { OrganisationsbeziehungsTyp, SortFieldOrganisationsbeziehung } from '@/api-client/generated/api';
import { useAuthStore, type AuthStore } from '@/stores/AuthStore';
import { useOrganisationsbeziehungStore, type OrganisationsbeziehungStore } from '@/stores/OrganisationsbeziehungStore';
import {
  OrganisationsTyp,
  useOrganisationStore,
  type Organisation,
  type OrganisationStore,
} from '@/stores/OrganisationStore';
import * as fileUtils from '@/utils/file';
import { DOMWrapper, enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import type { MockInstance } from 'vitest';
import {
  createMemoryHistory,
  createRouter,
  isNavigationFailure,
  NavigationFailureType,
  RouterView,
  type Router,
} from 'vue-router';
import OrganisationRelationshipSelector from './OrganisationRelationshipSelector.vue';
import OrganisationsbeziehungenSection from './OrganisationsbeziehungenSection.vue';

enableAutoUnmount(afterEach);

type TestState = {
  wrapper: VueWrapper;
  store: OrganisationsbeziehungStore;
  organisationStore: OrganisationStore;
  organisation: Organisation;
  openSection: () => Promise<void>;
  table: () => VueWrapper;
};

function setup(showDienststellennummerColumn: boolean = true, behoerde: boolean = false, router?: Router): TestState {
  document.body.innerHTML = '<div id="app"></div>';
  const store: OrganisationsbeziehungStore = useOrganisationsbeziehungStore();
  store.$reset();
  store.total = 90;
  store.loadBeziehungen = vi.fn().mockResolvedValue(undefined);
  const organisationStore: OrganisationStore = useOrganisationStore();
  organisationStore.$reset();
  const organisation: Organisation = DoFactory.getOrganisation({
    typ: behoerde ? OrganisationsTyp.Behoerde : OrganisationsTyp.Schule,
  });
  if (behoerde) {
    organisationStore.currentOrganisation = organisation;
  } else {
    organisationStore.currentSchule = organisation;
  }
  organisationStore.searchOrganisationsForRelationships = vi.fn().mockResolvedValue(undefined);
  organisationStore.createOrganisationRelationships = vi.fn(
    (_contextOrganisation: Organisation | undefined, selectedOrganisations: Organisation[]): Promise<void> => {
      organisationStore.relationshipBatch = {
        isRunning: false,
        isComplete: true,
        completed: selectedOrganisations.length,
        total: selectedOrganisations.length,
        progress: 100,
        failures: [],
      };
      return Promise.resolve();
    },
  );
  const attachTo: HTMLElement | string = document.getElementById('app') || '';
  const props: { headline: string; organisationId: string; showDienststellennummerColumn: boolean } = {
    headline: 'Zugeordnete Beziehungen anzeigen',
    organisationId: organisation.id,
    showDienststellennummerColumn,
  };
  const mountedWrapper: unknown = router
    ? mount(RouterView, { attachTo, attrs: props, global: { plugins: [router] } })
    : mount(OrganisationsbeziehungenSection, { attachTo, props });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  async function openSection(): Promise<void> {
    await wrapper.get('[data-testid="organisationsbeziehungen-toggle-button"]').trigger('click');
    await flushPromises();
  }
  function table(): VueWrapper {
    const resultTable: unknown = wrapper.findComponent({ name: 'ResultTable' });
    return resultTable as VueWrapper;
  }

  return { wrapper, store, organisationStore, organisation, openSection, table };
}

function emit(wrapper: VueWrapper, componentName: string, event: string, ...args: unknown[]): void {
  const instance: unknown = wrapper.findComponent({ name: componentName }).vm;
  if (typeof instance !== 'object' || instance === null || !('$emit' in instance)) {
    throw new Error(`The ${componentName} component does not expose Vue events.`);
  }
  const emitter: { $emit: (event: string, ...args: unknown[]) => void } = instance as {
    $emit: (event: string, ...args: unknown[]) => void;
  };
  emitter.$emit(event, ...args);
}

describe('Removing organisation relationships', (): void => {
  const removeButton: string = '[data-testid="organisationsbeziehungen-remove-button"]';
  const selectionCount: string = '[data-testid="organisationsbeziehungen-selection-count"]';
  const cancelButton: string = '[data-testid="organisationsbeziehungen-remove-cancel"]';
  const confirmButton: string = '[data-testid="organisationsbeziehungen-remove-confirm"]';

  type RemovalSetup = TestState & {
    body: DOMWrapper<Element>;
    selectAll: () => Promise<void>;
  };

  async function setupRemoval(behoerde: boolean, router?: Router): Promise<RemovalSetup> {
    const state: TestState = setup(!behoerde, behoerde, router);
    state.store.deleteBeziehung = vi.fn().mockResolvedValue(undefined);
    state.store.beziehungen = [
      DoFactory.getOrganisationsbeziehung({
        id: 'aufsicht-1',
        typ: OrganisationsbeziehungsTyp.Schulaufsicht,
        quelle: behoerde ? { id: 'schule-1', name: 'Schule Eins; "Nord"' } : state.organisation,
        ziel: behoerde ? state.organisation : { id: 'behoerde-1', name: 'Behörde Eins' },
      }),
      DoFactory.getOrganisationsbeziehung({
        id: behoerde ? 'aufsicht-2' : 'traeger-1',
        typ: behoerde ? OrganisationsbeziehungsTyp.Schulaufsicht : OrganisationsbeziehungsTyp.Schultraeger,
        quelle: behoerde ? { id: 'schule-2', name: 'Schule Zwei' } : state.organisation,
        ziel: behoerde ? state.organisation : { id: 'traeger-1', name: 'Schulträger Eins' },
      }),
    ];
    await state.openSection();

    return {
      ...state,
      body: new DOMWrapper(document.body),
      selectAll: async (): Promise<void> => {
        await state.wrapper.get('thead input[type="checkbox"]').setValue(true);
      },
    };
  }

  it('updates the same live region when selecting the first row and clearing the last row', async (): Promise<void> => {
    const { wrapper }: RemovalSetup = await setupRemoval(true);
    const status: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get(selectionCount);
    const checkbox: Omit<DOMWrapper<Element>, 'exists'> = wrapper.get('tbody input[type="checkbox"]');

    expect(status.element.localName).toBe('output');
    expect(status.text()).toBe('0 ausgewählt');
    expect(status.classes()).toContain('d-sr-only');

    await checkbox.trigger('click');
    expect(wrapper.get(selectionCount).element).toBe(status.element);
    expect(status.text()).toBe('1 ausgewählt');
    expect(status.classes()).not.toContain('d-sr-only');

    await checkbox.trigger('click');
    expect(wrapper.get(selectionCount).element).toBe(status.element);
    expect(status.text()).toBe('0 ausgewählt');
    expect(status.classes()).toContain('d-sr-only');
  });

  it('blocks leaving or updating the route and warns before unloading only while removal is running', async (): Promise<void> => {
    const router: Router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/details/:id', component: () => import('./OrganisationsbeziehungenSection.vue') },
        { path: '/other', component: { render: (): null => null } },
      ],
    });
    await router.push('/details/1');
    const { wrapper, store, body, selectAll }: RemovalSetup = await setupRemoval(false, router);
    let finishDeletion: ((value: undefined) => void) | undefined;
    const deletion: Promise<undefined> = new Promise((resolve: (value: undefined) => void): void => {
      finishDeletion = resolve;
    });
    vi.mocked(store.deleteBeziehung).mockReturnValueOnce(deletion);
    function dispatchBeforeUnload(): boolean {
      return window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    }

    await selectAll();
    await wrapper.get(removeButton).trigger('click');
    expect(dispatchBeforeUnload()).toBe(true);
    await body.get(confirmButton).trigger('click');

    expect(isNavigationFailure(await router.push('/other'), NavigationFailureType.aborted)).toBe(true);
    expect(isNavigationFailure(await router.push('/details/2'), NavigationFailureType.aborted)).toBe(true);
    expect(router.currentRoute.value.path).toBe('/details/1');
    expect(dispatchBeforeUnload()).toBe(false);
    expect(store.deleteBeziehung).toHaveBeenCalledExactlyOnceWith('aufsicht-1');

    if (!finishDeletion) {
      throw new Error('Deletion promise resolver was not initialized.');
    }
    finishDeletion(undefined);
    await flushPromises();

    expect(store.deleteBeziehung).toHaveBeenNthCalledWith(2, 'traeger-1');
    expect(wrapper.get('[data-testid="organisationsbeziehungen-remove-success"]').text()).toContain(
      '2 Beziehungen wurden erfolgreich aufgehoben.',
    );
    expect(dispatchBeforeUnload()).toBe(true);
    await router.push('/details/2');
    expect(router.currentRoute.value.path).toBe('/details/2');
    await router.push('/other');
    expect(router.currentRoute.value.path).toBe('/other');
  });

  describe('when a school has both relationship types but the client only knows the school right', (): void => {
    function setup(): Promise<RemovalSetup> {
      const authStore: AuthStore = useAuthStore();
      authStore.hasSchulverwaltungPermission = true;
      authStore.hasBehoerdenverwaltungPermission = false;
      authStore.hasSchultraegerverwaltungPermission = false;

      return setupRemoval(false);
    }

    it('allows selecting both types and sends both requests to the server', async (): Promise<void> => {
      const { wrapper, store, body, selectAll }: RemovalSetup = await setup();

      expect(wrapper.get(removeButton).attributes()).toHaveProperty('disabled');
      await selectAll();
      expect(wrapper.get(selectionCount).text()).toBe('2 ausgewählt');
      expect(wrapper.get(removeButton).attributes()).not.toHaveProperty('disabled');
      await wrapper.get(removeButton).trigger('click');
      await body.get(confirmButton).trigger('click');
      await flushPromises();

      expect(store.deleteBeziehung).toHaveBeenCalledTimes(2);
      expect(store.deleteBeziehung).toHaveBeenCalledWith('aufsicht-1');
      expect(store.deleteBeziehung).toHaveBeenCalledWith('traeger-1');
      expect(wrapper.get('[data-testid="organisationsbeziehungen-remove-success"]').text()).toBe(
        '2 Beziehungen wurden erfolgreich aufgehoben.',
      );
    });

    it('places the remove action before the search field in the same row', async (): Promise<void> => {
      const { wrapper, selectAll }: RemovalSetup = await setup();
      await selectAll();

      const row: Element = wrapper.get('[data-testid="organisationsbeziehungen-filter"]').element;
      const button: Element = wrapper.get(removeButton).element;
      const search: Element = wrapper.get('[data-testid="organisationsbeziehungen-filter-input"]').element;
      const count: Element = wrapper.get(selectionCount).element;
      expect(button.closest('[data-testid="organisationsbeziehungen-filter"]')).toBe(row);
      expect(search.closest('[data-testid="organisationsbeziehungen-filter"]')).toBe(row);
      expect(button.compareDocumentPosition(count) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(button.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe('when the confirmation is cancelled', (): void => {
    const setup = (): Promise<RemovalSetup> => setupRemoval(true);

    it('keeps the selection and sends no delete requests', async (): Promise<void> => {
      const { wrapper, store, body }: RemovalSetup = await setup();

      await wrapper.get('tbody input[type="checkbox"]').trigger('click');
      expect(wrapper.get(selectionCount).text()).toBe('1 ausgewählt');
      await wrapper.get(removeButton).trigger('click');
      expect(body.text()).toContain('Möchten Sie die Beziehungen zwischen den Organisationen aufheben?');
      expect(body.get(confirmButton).text()).toBe('Weiter');
      expect(body.get(cancelButton).text()).toBe('Abbrechen');
      await body.get(cancelButton).trigger('click');

      expect(wrapper.get(selectionCount).text()).toBe('1 ausgewählt');
      expect(store.deleteBeziehung).not.toHaveBeenCalled();
    });

    it('keeps the selection when closing the dialog from its header', async (): Promise<void> => {
      const { wrapper, store, body }: RemovalSetup = await setup();

      await wrapper.get('tbody input[type="checkbox"]').trigger('click');
      await wrapper.get(removeButton).trigger('click');
      await body.get('[data-testid="close-layout-card-button"]').trigger('click');

      expect(wrapper.get(selectionCount).text()).toBe('1 ausgewählt');
      expect(store.deleteBeziehung).not.toHaveBeenCalled();
    });
  });

  describe('when one delete request in a batch fails', (): void => {
    async function setup(): Promise<RemovalSetup & { finishFirst: (errorCode: string) => void }> {
      const authStore: AuthStore = useAuthStore();
      authStore.hasBehoerdenverwaltungPermission = true;
      authStore.hasSchulverwaltungPermission = false;
      const state: RemovalSetup = await setupRemoval(true);
      let finishFirst: ((errorCode: string) => void) | undefined;
      const promise: Promise<string> = new Promise((resolve: (errorCode: string) => void) => {
        finishFirst = resolve;
      });
      vi.mocked(state.store.deleteBeziehung).mockReturnValueOnce(promise);
      await state.selectAll();
      await state.wrapper.get(removeButton).trigger('click');
      await state.body.get(confirmButton).trigger('click');

      return { ...state, finishFirst: (errorCode: string): void => finishFirst?.(errorCode) };
    }

    it('shows progress, continues with the remaining requests and downloads the failed entry', async (): Promise<void> => {
      const { wrapper, store, body, organisation, finishFirst }: Awaited<ReturnType<typeof setup>> = await setup();

      const progress: string = '[data-testid="organisationsbeziehungen-remove-progress"]';
      expect(wrapper.get(progress).attributes('aria-valuenow')).toBe('0');
      expect(store.deleteBeziehung).toHaveBeenCalledExactlyOnceWith('aufsicht-1');
      finishFirst('MISSING_PERMISSIONS');
      await flushPromises();
      expect(store.deleteBeziehung).toHaveBeenNthCalledWith(2, 'aufsicht-2');
      expect(wrapper.get(progress).attributes('aria-valuenow')).toBe('100');
      expect(wrapper.get('[data-testid="organisationsbeziehungen-remove-success"]').text()).toContain(
        '1 Beziehung wurde erfolgreich aufgehoben.',
      );
      const error: string = body.get('[data-testid="organisationsbeziehungen-remove-errors-error-list-item-0"]').text();
      expect(error).toContain('Schule Eins');
      expect(error).toContain('nötigen Berechtigungen');
      const downloadSpy: MockInstance<typeof fileUtils.download> = vi
        .spyOn(fileUtils, 'download')
        .mockImplementation(vi.fn());
      try {
        await body.get('[data-testid="organisationsbeziehungen-remove-errors-save-button"]').trigger('click');
        expect(downloadSpy).toHaveBeenCalledExactlyOnceWith('Fehler-Organisationsbeziehungen.csv', expect.any(Blob));
        const file: Blob = downloadSpy.mock.calls[0]![1];
        const csv: string = await new Promise((resolve: (value: string) => void, reject: (error: Error) => void) => {
          const reader: FileReader = new FileReader();
          reader.onload = (): void => {
            if (typeof reader.result === 'string') {
              resolve(reader.result);
            } else {
              reject(new Error('Expected the error report as text'));
            }
          };
          reader.onerror = (): void => reject(new Error('Could not read the error report'));
          reader.readAsText(file);
        });
        expect(csv).toContain('Name;Fehlermeldung\n');
        expect(csv).toContain(
          '"Schule Eins; ""Nord"" (Schulaufsicht)";Sie verfügen nicht über die nötigen Berechtigungen',
        );
        expect(csv).not.toContain('Schule Zwei');
      } finally {
        downloadSpy.mockRestore();
      }
      await body.get('[data-testid="organisationsbeziehungen-remove-errors-discard-button"]').trigger('click');
      await body.get('[data-testid="confirm-close-bulk-error-dialog-button"]').trigger('click');
      await wrapper.get('[data-testid="organisationsbeziehungen-remove-finish"]').trigger('click');

      expect(store.loadBeziehungen).toHaveBeenCalledTimes(2);
      expect(store.loadBeziehungen).toHaveBeenLastCalledWith(organisation.id, expect.objectContaining({ offset: 0 }));
      expect(wrapper.get(removeButton).attributes()).toHaveProperty('disabled');
    });
  });

  it('updates the existing failure live region when no relationships were removed', async (): Promise<void> => {
    const { wrapper, store, body }: RemovalSetup = await setupRemoval(true);
    let finishRemoval: ((errorCode: string) => void) | undefined;
    const pendingRemoval: Promise<string> = new Promise((resolve: (errorCode: string) => void) => {
      finishRemoval = resolve;
    });
    vi.mocked(store.deleteBeziehung).mockReturnValueOnce(pendingRemoval);

    await wrapper.get('tbody input[type="checkbox"]').trigger('click');
    await wrapper.get(removeButton).trigger('click');
    await body.get(confirmButton).trigger('click');
    const status: string = 'output[data-testid="organisationsbeziehungen-remove-failure"]';
    const output: Element = wrapper.get(status).element;
    expect(wrapper.get(status).text()).toBe('');

    finishRemoval?.('MISSING_PERMISSIONS');
    await flushPromises();

    expect(wrapper.get(status).element).toBe(output);
    expect(wrapper.get(status).text()).toBe('Nicht alle Organisationsbeziehungen konnten aufgehoben werden.');
    expect(body.get('[data-testid="organisationsbeziehungen-remove-errors-error-list-item-0"]').text()).toContain(
      'nötigen Berechtigungen',
    );
  });

  describe('when switching pages', (): void => {
    const setup = (): Promise<RemovalSetup> => setupRemoval(true);

    it('drops the selection instead of carrying it to the next page', async (): Promise<void> => {
      const { wrapper, selectAll }: RemovalSetup = await setup();
      await selectAll();
      expect(wrapper.get(selectionCount).text()).toBe('2 ausgewählt');
      emit(wrapper, 'ResultTable', 'onPageUpdate', 2);
      await flushPromises();
      expect(wrapper.get(selectionCount).text()).toBe('0 ausgewählt');
      expect(wrapper.get(removeButton).attributes()).toHaveProperty('disabled');
    });
  });

  describe('when applying a different search filter', (): void => {
    const setup = (): Promise<RemovalSetup> => setupRemoval(true);

    it('drops the selection even if the selected relationships still match', async (): Promise<void> => {
      const { wrapper, selectAll }: RemovalSetup = await setup();
      await selectAll();
      emit(wrapper, 'OrganisationsbeziehungenFilter', 'onApplySearchFilter', 'Schule');
      await flushPromises();
      expect(wrapper.get(selectionCount).text()).toBe('0 ausgewählt');
      expect(wrapper.get(removeButton).attributes()).toHaveProperty('disabled');
    });
  });
});

describe('OrganisationsbeziehungenSection', (): void => {
  it('should reset the relationship batch when unmounted', (): void => {
    const { wrapper, organisationStore }: TestState = setup();
    organisationStore.resetOrganisationRelationshipBatch = vi.fn();

    wrapper.unmount();

    expect(organisationStore.resetOrganisationRelationshipBatch).toHaveBeenCalledOnce();
  });

  it('should render its headline without loading while collapsed and load when expanded', async (): Promise<void> => {
    const { wrapper, store, organisation, openSection }: TestState = setup();
    expect(wrapper.get('[data-testid="organisationsbeziehungen-headline"]').text()).toBe(
      'Zugeordnete Beziehungen anzeigen',
    );
    expect(store.loadBeziehungen).not.toHaveBeenCalled();

    await openSection();

    expect(wrapper.get('[data-testid="organisationsbeziehungen-toggle-button"]').attributes('aria-expanded')).toBe(
      'true',
    );
    expect(store.loadBeziehungen).toHaveBeenCalledExactlyOnceWith(organisation.id, {
      offset: 0,
      limit: 30,
      searchString: '',
      sortField: 'typ',
      sortOrder: 'asc',
    });
    await openSection();
    expect(wrapper.get('[data-testid="organisationsbeziehungen-toggle-button"]').attributes('aria-expanded')).toBe(
      'false',
    );
    expect(store.loadBeziehungen).toHaveBeenCalledTimes(1);
  });

  it.each([true, false])(
    'should render the other organisation when the context is the source: %s',
    async (asQuelle: boolean): Promise<void> => {
      const { wrapper, store, organisation, openSection }: TestState = setup();
      const related: Organisation = DoFactory.getSchule();
      store.beziehungen = [
        DoFactory.getOrganisationsbeziehung({
          typ: OrganisationsbeziehungsTyp.Schulaufsicht,
          quelle: asQuelle
            ? { id: organisation.id, name: organisation.name }
            : { id: related.id, name: related.name, dienststellennummer: related.kennung },
          ziel: asQuelle
            ? { id: related.id, name: related.name, dienststellennummer: related.kennung }
            : { id: organisation.id, name: organisation.name },
        }),
        DoFactory.getOrganisationsbeziehung(),
      ];

      await openSection();

      const text: string = wrapper.get('[data-testid="organisationsbeziehungen-table"]').text();
      expect(text).toContain(related.name);
      expect(text).toContain(related.kennung);
      expect(text).toContain('Schulaufsicht');
      expect(text).not.toContain(organisation.name);
      expect(wrapper.findComponent({ name: 'ResultTable' }).props('items')).toHaveLength(1);
    },
  );

  it('should render a missing Kennung fallback', async (): Promise<void> => {
    const { wrapper, store, organisation, openSection }: TestState = setup();
    const related: Organisation = DoFactory.getOrganisation();
    store.beziehungen = [
      DoFactory.getOrganisationsbeziehung({
        quelle: { id: organisation.id, name: organisation.name },
        ziel: { id: related.id, name: related.name, dienststellennummer: null },
      }),
    ];

    await openSection();

    expect(wrapper.get('[data-testid="organisationsbeziehungen-table"]').text()).toContain('---');
  });

  it.each([true, false])(
    'should show the Kennung column only when enabled: %s',
    async (show: boolean): Promise<void> => {
      const { wrapper, openSection }: TestState = setup(show);
      await openSection();
      expect(wrapper.get('[data-testid="organisationsbeziehungen-table"]').text().includes('Dienststellennummer')).toBe(
        show,
      );
    },
  );

  it('should load the requested page and reset pagination when the page size changes', async (): Promise<void> => {
    const { wrapper, store, organisation, openSection, table }: TestState = setup();
    await openSection();
    emit(wrapper, 'ResultTable', 'onPageUpdate', 3);
    await flushPromises();
    expect(store.loadBeziehungen).toHaveBeenLastCalledWith(
      organisation.id,
      expect.objectContaining({ offset: 60, limit: 30 }),
    );
    emit(wrapper, 'ResultTable', 'onItemsPerPageUpdate', 10);
    await flushPromises();
    expect(store.loadBeziehungen).toHaveBeenLastCalledWith(
      organisation.id,
      expect.objectContaining({ offset: 0, limit: 10 }),
    );
    expect(table().exists()).toBe(true);
  });

  it('should apply changed search filters from page one and ignore unchanged filters', async (): Promise<void> => {
    const { wrapper, store, organisation, openSection }: TestState = setup();
    await openSection();
    emit(wrapper, 'ResultTable', 'onPageUpdate', 2);
    await flushPromises();
    emit(wrapper, 'OrganisationsbeziehungenFilter', 'onApplySearchFilter', 'Schule');
    await flushPromises();
    expect(store.loadBeziehungen).toHaveBeenLastCalledWith(
      organisation.id,
      expect.objectContaining({ offset: 0, searchString: 'Schule' }),
    );
    vi.mocked(store.loadBeziehungen).mockClear();
    emit(wrapper, 'OrganisationsbeziehungenFilter', 'onApplySearchFilter', 'Schule');
    await flushPromises();
    expect(store.loadBeziehungen).not.toHaveBeenCalled();
  });

  it('should apply sorting from page one and ignore updates without a sort field', async (): Promise<void> => {
    const { wrapper, store, organisation, openSection }: TestState = setup();
    await openSection();
    emit(wrapper, 'ResultTable', 'onPageUpdate', 2);
    await flushPromises();
    emit(wrapper, 'ResultTable', 'onTableUpdate', {
      sortField: SortFieldOrganisationsbeziehung.AndereOrganisationName,
      sortOrder: 'desc',
    });
    await flushPromises();
    expect(store.loadBeziehungen).toHaveBeenLastCalledWith(
      organisation.id,
      expect.objectContaining({ offset: 0, sortField: 'andereOrganisationName', sortOrder: 'desc' }),
    );
    vi.mocked(store.loadBeziehungen).mockClear();
    emit(wrapper, 'ResultTable', 'onTableUpdate', { sortField: undefined, sortOrder: 'asc' });
    await flushPromises();
    expect(store.loadBeziehungen).not.toHaveBeenCalled();
  });

  it('should keep assignment available when relationship loading fails', async (): Promise<void> => {
    const { wrapper, store, openSection }: TestState = setup();
    store.errorCode = 'UNSPECIFIED_ERROR';

    await openSection();

    expect(wrapper.find('[data-testid="organisationsbeziehungen-error-alert"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="organisationsbeziehungen-table"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="organisationsbeziehungen-remove-button"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="organisationsbeziehungen-add-button"]').isVisible()).toBe(true);
  });

  it('should replace the table inline and restore its expanded page without reloading on cancel', async (): Promise<void> => {
    const { wrapper, store, openSection }: TestState = setup();
    await openSection();
    emit(wrapper, 'ResultTable', 'onPageUpdate', 2);
    await flushPromises();

    await wrapper.get('[data-testid="organisationsbeziehungen-add-button"]').trigger('click');
    await flushPromises();

    expect(wrapper.findComponent(OrganisationRelationshipSelector).exists()).toBe(true);
    expect(wrapper.find('[data-testid="organisationsbeziehungen-table"]').exists()).toBe(false);
    await wrapper.get('[data-testid="org-selector-cancel-button"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[data-testid="organisationsbeziehungen-table"]').isVisible()).toBe(true);
    expect(wrapper.findComponent({ name: 'ResultTable' }).props()).toMatchObject({ currentPage: 2 });
    expect(store.loadBeziehungen).toHaveBeenCalledTimes(2);
  });

  it('should refresh the existing table from page one after successful saves and retain filters', async (): Promise<void> => {
    const { wrapper, store, organisation, organisationStore, openSection }: TestState = setup();
    const selectedOrganisation: Organisation = DoFactory.getOrganisation({ typ: OrganisationsTyp.Behoerde });
    await openSection();
    emit(wrapper, 'OrganisationsbeziehungenFilter', 'onApplySearchFilter', 'Schule');
    await flushPromises();
    emit(wrapper, 'ResultTable', 'onPageUpdate', 2);
    await flushPromises();
    await wrapper.get('[data-testid="organisationsbeziehungen-add-button"]').trigger('click');
    await flushPromises();
    organisationStore.searchedOrganisations = [selectedOrganisation];
    await flushPromises();
    await wrapper.get(`[data-testid="org-selector-checkbox-${selectedOrganisation.id}"] input`).trigger('click');
    await wrapper.get('[data-testid="org-selector-create-button"]').trigger('click');
    await flushPromises();
    expect(organisationStore.createOrganisationRelationships).toHaveBeenCalledExactlyOnceWith(organisation, [
      selectedOrganisation,
    ]);
    await wrapper.get('[data-testid="org-selector-finish"]').trigger('click');
    await flushPromises();

    expect(wrapper.get('[data-testid="organisationsbeziehungen-table"]').isVisible()).toBe(true);
    expect(wrapper.findComponent({ name: 'ResultTable' }).props()).toMatchObject({ currentPage: 1 });
    expect(store.loadBeziehungen).toHaveBeenLastCalledWith(
      organisation.id,
      expect.objectContaining({ offset: 0, searchString: 'Schule' }),
    );
  });
});

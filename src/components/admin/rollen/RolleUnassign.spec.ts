import routes from '@/router/routes';
import { useBulkOperationStore, type BulkOperationStore } from '@/stores/BulkOperationStore';
import type { Organisation } from '@/stores/OrganisationStore';
import { RollenArt, type RolleResponse, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
import { OperationType } from '@/stores/types/bulkOperationTypes';
import type { Person } from '@/stores/types/Person';
import { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
import { flushPromises, mount, VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import { vi, type MockInstance } from 'vitest';
import { nextTick } from 'vue';
import { createRouter, createWebHistory, type Router } from 'vue-router';
import RolleUnassign from './RolleUnassign.vue';

let wrapper: VueWrapper | null = null;
let router: Router;
const bulkOperationStore: BulkOperationStore = useBulkOperationStore();

let person: Person;

type Props = {
  isDialogVisible: boolean;
  selectedPersonen: Map<string, PersonWithZuordnungen>;
  selectedOrganisationFromFilter: Organisation;
  selectedRolleFromFilter?: RolleResponse;
};

function mountComponent(partialProps: Partial<Props> = {}): VueWrapper<InstanceType<typeof RolleUnassign>> {
  const props: Props = {
    isDialogVisible: true,
    selectedPersonen: new Map<string, PersonWithZuordnungen>([
      [person.id, new PersonWithZuordnungen(person, [DoFactory.getZuordnung()])],
    ]),
    selectedOrganisationFromFilter: DoFactory.getSchule({ id: '1234567' }),
    selectedRolleFromFilter: DoFactory.getRolleResponse({
      id: 'rolle-id-123',
      name: 'Lehrer',
      rollenart: RollenArt.Lehr,
    }),
    ...partialProps,
  };

  return mount(RolleUnassign, {
    attachTo: document.getElementById('app') || '',
    props,
  });
}

beforeEach(async () => {
  document.body.innerHTML = `<div><div id="app"></div></div>`;
  router = createRouter({
    history: createWebHistory(),
    routes,
  });

  await router.push('/');
  await router.isReady();
  bulkOperationStore.$reset();
  vi.restoreAllMocks();
  person = DoFactory.getPerson();
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
});

describe('RolleUnassign.vue', () => {
  test('renders the component', () => {
    wrapper = mountComponent();
    expect(wrapper.exists()).toBe(true);
  });

  test.each([[true], [false]])('renders the dialog when isDialogVisible=%s', async (isDialogVisible: boolean) => {
    wrapper = mountComponent({ isDialogVisible });
    await nextTick();

    const layoutCard: Element | null = document.body.querySelector('[data-testid="rolle-unassign-layout-card"]');

    if (isDialogVisible) {
      expect(layoutCard).not.toBeNull();
    } else {
      expect(layoutCard).toBeNull();
    }
  });

  test('submits the preselected Rolle and closes after success', async () => {
    wrapper = mountComponent();
    const submitButton: Element | null = document.body.querySelector('[data-testid="rolle-unassign-submit-button"]');

    expect(submitButton).not.toBeNull();
    await flushPromises();

    const personenkontextCreate: VueWrapper = wrapper.findComponent({ ref: 'personenkontext-create' });
    const rolleAutocomplete: VueWrapper = personenkontextCreate.findComponent({ ref: 'rolle-select' });
    expect(personenkontextCreate.props()).toHaveProperty(
      'selectedRolle',
      expect.objectContaining({ value: 'rolle-id-123', title: 'Lehrer' }),
    );

    expect(rolleAutocomplete.props()).toHaveProperty('error', false);
    const resetSpy: MockInstance = vi.spyOn(bulkOperationStore, 'resetState');
    const unassignSpy: MockInstance = vi
      .spyOn(bulkOperationStore, 'bulkUnassignPersonenFromRolle')
      .mockImplementationOnce((): Promise<void> => {
        bulkOperationStore.$patch({ currentOperation: { progress: 100, complete: true } });
        return Promise.resolve();
      });

    submitButton?.dispatchEvent(new Event('click'));
    await flushPromises();

    await vi.waitFor(() =>
      expect(unassignSpy).toHaveBeenCalledExactlyOnceWith('1234567', 'rolle-id-123', [person.id], false),
    );
    await nextTick();
    expect(wrapper.findComponent({ name: 'PersonBulkError' }).exists()).toBe(false);

    const closeButton: HTMLElement | null = document.body.querySelector('[data-testid="rolle-unassign-close-button"]');
    expect(closeButton).not.toBeNull();
    closeButton?.click();
    await nextTick();

    expect(resetSpy).toHaveBeenCalledOnce();
    expect(wrapper.emitted('update:dialogExit')).toEqual([[true]]);
  });

  test('does not restore the filter Rolle after replacing and clearing the selection', async () => {
    wrapper = mountComponent();
    const personenkontextCreate: VueWrapper = wrapper.findComponent({ ref: 'personenkontext-create' });
    const rolleAutocomplete: VueWrapper = personenkontextCreate.findComponent({ ref: 'rolle-select' });
    const replacementRolle: TranslatedRolleWithAttrs = DoFactory.getTranslatedRolleWithAttrs();

    expect(personenkontextCreate.props()).toHaveProperty(
      'selectedRolle',
      expect.objectContaining({ value: 'rolle-id-123', title: 'Lehrer' }),
    );
    expect(rolleAutocomplete.props()).toHaveProperty(
      'modelValue',
      expect.objectContaining({ value: 'rolle-id-123', title: 'Lehrer' }),
    );

    await rolleAutocomplete.setValue(replacementRolle);
    await flushPromises();
    expect(personenkontextCreate.props()).toHaveProperty('selectedRolle', replacementRolle);
    expect(rolleAutocomplete.props()).toHaveProperty('modelValue', replacementRolle);

    await rolleAutocomplete.get('.v-field__clearable .v-icon').trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(personenkontextCreate.props()).toHaveProperty('selectedRolle', null));
    expect(rolleAutocomplete.props()).toHaveProperty('modelValue', null);

    const unassignSpy: MockInstance = vi.spyOn(bulkOperationStore, 'bulkUnassignPersonenFromRolle');
    const submitButton: Element | null = document.body.querySelector('[data-testid="rolle-unassign-submit-button"]');
    submitButton?.dispatchEvent(new Event('click'));
    await flushPromises();

    await vi.waitFor(() => expect(rolleAutocomplete.props()).toHaveProperty('error', true));
    expect(unassignSpy).not.toHaveBeenCalled();
  });

  test('cancel button closes dialog and resets store', async () => {
    wrapper = mountComponent();
    const cancelButton: Element | null = document.body.querySelector('[data-testid="rolle-unassign-discard-button"]');
    expect(cancelButton).not.toBeNull();

    expect(wrapper.emitted('update:dialogExit')).toBeUndefined();
    cancelButton?.dispatchEvent(new Event('click'));
    await flushPromises();

    expect(wrapper.emitted('update:dialogExit')).toEqual([[false]]);
    expect(bulkOperationStore.currentOperation?.progress).toBe(0);
  });

  test('shows progressbar during unassign', async () => {
    wrapper = mountComponent();
    bulkOperationStore.currentOperation = {
      isRunning: true,
      progress: 25,
      errors: new Map(),
      type: null,
      complete: false,
      data: new Map(),
    };
    await nextTick();

    const progressBar: Element | null = document.body.querySelector('[data-testid="rolle-unassign-progressbar"]');
    expect(progressBar).not.toBeNull();
  });

  test('shows failed unassignments for a selected Lern Rolle and closes after confirmation', async () => {
    const lernRolle: TranslatedRolleWithAttrs = DoFactory.getTranslatedRolleWithAttrs({ rollenart: RollenArt.Lern });
    const resetSpy: MockInstance = vi.spyOn(bulkOperationStore, 'resetState');
    const unassignSpy: MockInstance = vi
      .spyOn(bulkOperationStore, 'bulkUnassignPersonenFromRolle')
      .mockImplementationOnce((): Promise<void> => {
        bulkOperationStore.currentOperation = {
          type: OperationType.ROLLE_UNASSIGN,
          isRunning: false,
          progress: 100,
          complete: true,
          errors: new Map([[person.id, 'NO_EDITABLE_ZUORDNUNGEN_LEFT']]),
          data: new Map(),
        };
        return Promise.resolve();
      });

    wrapper = mountComponent({ selectedRolleFromFilter: undefined });
    const personenkontextCreate: VueWrapper = wrapper.findComponent({ ref: 'personenkontext-create' });
    const rolleAutocomplete: VueWrapper = personenkontextCreate.findComponent({ ref: 'rolle-select' });
    expect(rolleAutocomplete.props()).toHaveProperty('modelValue', null);
    await rolleAutocomplete.setValue(lernRolle);
    await flushPromises();

    const submitButton: HTMLElement | null = document.body.querySelector(
      '[data-testid="rolle-unassign-submit-button"]',
    );
    expect(submitButton).not.toBeNull();
    submitButton?.click();
    await flushPromises();

    await vi.waitFor(() => {
      const errorEntry: Element | null = document.body.querySelector(
        '[data-testid="person-bulk-error-error-list-item-0"]',
      );
      expect(errorEntry?.textContent).toContain(person.name.familienname);
    });
    expect(unassignSpy).toHaveBeenCalledExactlyOnceWith('1234567', lernRolle.value, [person.id], true);
    expect(wrapper.emitted('update:dialogExit')).toBeUndefined();

    const discardButton: HTMLElement | null = document.body.querySelector(
      '[data-testid="person-bulk-error-discard-button"]',
    );
    expect(discardButton).not.toBeNull();
    discardButton?.click();
    await nextTick();

    const confirmButton: HTMLElement | null = document.body.querySelector(
      '[data-testid="confirm-close-bulk-error-dialog-button"]',
    );
    expect(confirmButton).not.toBeNull();
    confirmButton?.click();
    await nextTick();

    expect(resetSpy).toHaveBeenCalledOnce();
    expect(wrapper.emitted('update:dialogExit')).toEqual([[true]]);
  });
});

import routes from '@/router/routes';
import { useBulkOperationStore, type BulkOperationStore } from '@/stores/BulkOperationStore';
import type { Organisation } from '@/stores/OrganisationStore';
import type { Person } from '@/stores/types/Person';
import { PersonWithZuordnungen } from '@/stores/types/PersonWithZuordnungen';
import type { Zuordnung } from '@/stores/types/Zuordnung';
import { flushPromises, mount, VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import type { MockInstance } from 'vitest';
import { nextTick } from 'vue';
import { createRouter, createWebHistory, type Router } from 'vue-router';
import OrganisationUnassign from './OrganisationUnassign.vue';

let wrapper: VueWrapper | null = null;
let router: Router;
let resetStateSpy: MockInstance<BulkOperationStore['resetState']>;
const bulkOperationStore: BulkOperationStore = useBulkOperationStore();

type Props = {
  isDialogVisible: boolean;
  selectedPersonen: Map<string, PersonWithZuordnungen>;
  selectedOrganisation: Organisation;
};

const schule: Organisation = DoFactory.getSchule();
const person: Person = DoFactory.getPerson();
const zuordnung: Zuordnung = DoFactory.getZuordnung({}, { organisation: schule });

function mountComponent(partialProps: Partial<Props> = {}): VueWrapper<InstanceType<typeof OrganisationUnassign>> {
  const props: Props = {
    isDialogVisible: true,
    selectedPersonen: new Map<string, PersonWithZuordnungen>([
      [person.id, new PersonWithZuordnungen(person, [zuordnung])],
    ]),
    selectedOrganisation: schule,
    ...partialProps,
  };

  return mount(OrganisationUnassign, {
    attachTo: document.getElementById('app') || '',
    props,
  });
}

beforeEach(async () => {
  document.body.innerHTML = `
    <div>
      <div id="app"></div>
    </div>
  `;

  router = createRouter({
    history: createWebHistory(),
    routes,
  });

  await router.push('/');
  await router.isReady();
  bulkOperationStore.$reset();
  vi.restoreAllMocks();
  resetStateSpy = vi.spyOn(bulkOperationStore, 'resetState');
});

afterEach((): void => {
  wrapper?.unmount();
  wrapper = null;
});

describe('OrganisationUnassign', () => {
  test('should render the component', () => {
    wrapper = mountComponent();
    expect(wrapper.exists()).toBe(true);
  });

  test.each([[true], [false]])('renders the dialog when isDialogVisible=%s', async (isDialogVisible: boolean) => {
    wrapper = mountComponent({ isDialogVisible });
    await nextTick();
    const layoutCard: Element | null = document.body.querySelector('[data-testid="org-unassign-layout-card"]');
    if (isDialogVisible) {
      expect(layoutCard).not.toBeNull();
    } else {
      expect(layoutCard).toBeNull();
    }
  });

  test('should submit the selected people and close after successful unassignment', async () => {
    const operation: BulkOperationStore['currentOperation'] = bulkOperationStore.currentOperation;
    const unassignSpy: MockInstance = vi
      .spyOn(bulkOperationStore, 'bulkUnassignPersonenFromOrg')
      .mockImplementation((): Promise<void> => {
        operation!.progress = 100;
        return Promise.resolve();
      });
    wrapper = mountComponent();

    document.body.querySelector<HTMLButtonElement>('[data-testid="org-unassign-submit-button"]')!.click();
    await flushPromises();

    expect(unassignSpy).toHaveBeenCalledExactlyOnceWith(schule.id, [person.id]);
    expect(document.body.querySelector('[data-testid="person-bulk-error-layout-card"]')).toBeNull();
    document.body.querySelector<HTMLButtonElement>('[data-testid="org-unassign-close-button"]')!.click();
    await flushPromises();

    expect(wrapper.emitted('update:dialogExit')).toEqual([[true]]);
    expect(resetStateSpy).toHaveBeenCalledOnce();
  });

  test('should list the affected person and finish when the error dialog is dismissed', async () => {
    const operation: BulkOperationStore['currentOperation'] = bulkOperationStore.currentOperation;
    vi.spyOn(bulkOperationStore, 'bulkUnassignPersonenFromOrg').mockImplementation((): Promise<void> => {
      operation!.errors.set(person.id, 'UNSPECIFIED_ERROR');
      operation!.progress = 100;
      return Promise.resolve();
    });
    wrapper = mountComponent();

    document.body.querySelector<HTMLButtonElement>('[data-testid="org-unassign-submit-button"]')!.click();
    await flushPromises();

    const errorEntry: Element | null = document.body.querySelector(
      '[data-testid="person-bulk-error-error-list-item-0"]',
    );
    expect(errorEntry?.textContent).toContain(`${person.name.vorname} ${person.name.familienname}`);
    expect(wrapper.emitted('update:dialogExit')).toBeUndefined();

    document.body.querySelector<HTMLButtonElement>('[data-testid="person-bulk-error-discard-button"]')!.click();
    await flushPromises();
    document.body.querySelector<HTMLButtonElement>('[data-testid="confirm-close-bulk-error-dialog-button"]')!.click();
    await flushPromises();

    expect(wrapper.emitted('update:dialogExit')).toEqual([[true]]);
    expect(resetStateSpy).toHaveBeenCalledOnce();
  });

  test('cancel button closes dialog and resets store', async () => {
    wrapper = mountComponent();
    const cancelButton: Element | null = document.body.querySelector('[data-testid="org-unassign-discard-button"]');
    expect(cancelButton).not.toBeNull();

    expect(wrapper.emitted('update:dialogExit')).toBeUndefined();
    cancelButton!.dispatchEvent(new Event('click'));
    await flushPromises();

    expect(wrapper.emitted('update:dialogExit')).toEqual([[false]]);
    expect(resetStateSpy).toHaveBeenCalledOnce();
  });

  test('shows progressbar when unassigning', async () => {
    wrapper = mountComponent();
    if (bulkOperationStore.currentOperation) {
      bulkOperationStore.currentOperation.progress = 25;
    }
    await nextTick();

    const progressBar: Element | null = document.body.querySelector('[data-testid="org-unassign-progressbar"]');
    expect(progressBar).not.toBeNull();
  });
});

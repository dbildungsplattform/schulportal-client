import messages from '@/locales/de-DE.json';
import { useAuthStore } from '@/stores/AuthStore';
import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
import { usePersonStore, type PersonStore } from '@/stores/PersonStore';
import { RollenSystemRecht, useRolleStore, type RolleStore } from '@/stores/RolleStore';
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import { h, type VNode } from 'vue';
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router';

enableAutoUnmount(afterEach);

type Scenario = {
  view: VueWrapper;
  router: Router;
  kontextStore: PersonenkontextStore;
  personStore: PersonStore;
  rolleStore: RolleStore;
};

async function mountPage(): Promise<Scenario> {
  document.body.innerHTML = '<div id="app"></div>';
  useAuthStore().currentUser = null;
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  const personStore: PersonStore = usePersonStore();
  const rolleStore: RolleStore = useRolleStore();
  kontextStore.$reset();
  personStore.$reset();
  rolleStore.$reset();

  const mockAction: () => Promise<void> = (): Promise<void> => Promise.resolve();
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/form',
        component: () => import('./PersonCreationPage.vue'),
        props: {
          heading: 'Person anlegen',
          headingTestId: 'test-heading',
          createLabel: 'Anlegen',
          discardLabel: 'Abbrechen',
          createAnotherLabel: 'Weitere Person anlegen',
          successMessageKey: 'admin.person.createdSuccessfully',
          organisationSearchPermission: RollenSystemRecht.PersonenVerwalten,
          savePerson: mockAction,
          openList: mockAction,
          openDetails: mockAction,
          openForm: mockAction,
        },
      },
      { path: '/list', component: { render: (): VNode => h('div') } },
    ],
  });
  await router.push('/form');
  const view: VueWrapper = mount(RouterView, {
    attachTo: document.getElementById('app') || '',
    global: { plugins: [router] },
  });
  await flushPromises();
  return { view, router, kontextStore, personStore, rolleStore };
}

describe('PersonCreationPage', () => {
  describe('overlapping blocking errors', () => {
    async function setup(): Promise<Scenario> {
      const scenario: Scenario = await mountPage();
      scenario.personStore.errorCode = 'PERSON_ERROR';
      scenario.rolleStore.errorCode = 'ROLLE_ERROR';
      scenario.kontextStore.errorCode = 'REQUIRED_STEP_UP_LEVEL_NOT_MET';
      await flushPromises();
      return scenario;
    }

    test('shows the Personenkontext error ahead of the Rolle and Person errors', async (): Promise<void> => {
      const { view, kontextStore }: Scenario = await setup();
      const title: string = '[data-testid$="alert-title"]';
      expect(view.findAll(title)).toHaveLength(1);
      expect(view.get(title).text()).toBe(messages.admin.personenkontext.title.REQUIRED_STEP_UP_LEVEL_NOT_MET);

      kontextStore.errorCode = '';
      await flushPromises();
      expect(view.findAll(title)).toHaveLength(1);
      expect(view.get(title).text()).toBe(messages.admin.rolle.title.ROLLE_ERROR);
    });
  });

  describe('leaving a form with unsaved changes', () => {
    async function setup(): Promise<Scenario> {
      const scenario: Scenario = await mountPage();
      await scenario.view
        .getComponent({ name: 'PersonenkontextCreate' })
        .getComponent({ ref: 'schulenFilter' })
        .getComponent({ ref: 'personenkontext-create-organisation-select' })
        .setValue(DoFactory.getSchule());
      await flushPromises();
      return scenario;
    }

    test('blocks navigation until the user confirms discarding the changes', async (): Promise<void> => {
      const { router }: Scenario = await setup();
      const navigation: ReturnType<Router['push']> = router.push('/list');
      const confirmButton: HTMLButtonElement = await vi.waitUntil((): HTMLButtonElement | null =>
        document.querySelector('[data-testid="confirm-unsaved-changes-button"]'),
      );
      expect(router.currentRoute.value.path).toBe('/form');

      confirmButton.click();
      await navigation;

      expect(router.currentRoute.value.path).toBe('/list');
    });
  });
});

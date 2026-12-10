import type { DBiamPersonResponse } from '@/api-client/generated';
import routes from '@/router/routes';
import { useAuthStore } from '@/stores/AuthStore';
import type { Organisation } from '@/stores/OrganisationStore';
import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
import { usePersonStore, type PersonStore } from '@/stores/PersonStore';
import {
  RollenArt,
  RollenMerkmal,
  RollenSystemRecht,
  useRolleStore,
  type RolleStore,
  type TranslatedRolleWithAttrs,
} from '@/stores/RolleStore';
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import { h, type VNode } from 'vue';
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw, type Router } from 'vue-router';

enableAutoUnmount(afterEach);

type Scenario = {
  view: VueWrapper;
  router: Router;
  kontextStore: PersonenkontextStore;
  rolleStore: RolleStore;
  personStore: PersonStore;
  organisation: Organisation;
  rolle: TranslatedRolleWithAttrs;
};

async function mountRoute(rolle: TranslatedRolleWithAttrs): Promise<Scenario> {
  document.body.innerHTML = '<div id="app"></div>';
  useAuthStore().currentUser = null;
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  kontextStore.$reset();
  vi.mocked(kontextStore.createPersonWithKontexte).mockReset();
  const rolleStore: RolleStore = useRolleStore();
  rolleStore.$reset();
  vi.mocked(rolleStore.getRollenForPersonenkontextCreation).mockClear();
  rolleStore.rollenForPersonenkontextCreation = [rolle];
  const personStore: PersonStore = usePersonStore();
  personStore.$reset();
  vi.mocked(personStore.getPersonenuebersichtById).mockClear();

  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...routes.filter((route: RouteRecordRaw): boolean => route.name === 'create-person'),
      { name: 'person-management', path: '/admin/personen', component: { render: (): VNode => h('div') } },
    ],
  });
  await router.push({ name: 'create-person' });
  const view: VueWrapper = mount(RouterView, {
    attachTo: document.getElementById('app') || '',
    global: { plugins: [router] },
  });
  await flushPromises();
  return { view, router, kontextStore, rolleStore, personStore, organisation: DoFactory.getSchule(), rolle };
}

async function selectZuordnung({ view, organisation, rolle }: Scenario): Promise<void> {
  const context: Omit<VueWrapper, 'exists'> = view.getComponent({ name: 'PersonenkontextCreate' });
  await context
    .getComponent({ ref: 'schulenFilter' })
    .getComponent({ ref: 'personenkontext-create-organisation-select' })
    .setValue(organisation);
  await context.getComponent({ ref: 'rollen-select' }).setValue([rolle]);
  await flushPromises();
}

describe('FullPersonCreationView', () => {
  describe('organisation and Rollen searches', () => {
    async function setup(): Promise<Scenario> {
      const scenario: Scenario = await mountRoute(
        DoFactory.getTranslatedRolleWithAttrs({ rollenart: RollenArt.Lehr, merkmale: [] }),
      );
      scenario.personStore.allLandesbedienstetePersonen = [DoFactory.getPersonLandesbediensteterSearchResponse()];
      await selectZuordnung(scenario);
      return scenario;
    }

    test('uses PersonenVerwalten for organisations but no systemrecht filter for Rollen', async (): Promise<void> => {
      const { view, rolleStore, personStore, organisation }: Scenario = await setup();
      expect(
        view
          .getComponent({ name: 'PersonenkontextCreate' })
          .getComponent({ ref: 'schulenFilter' })
          .props('systemrechteForSearch'),
      ).toEqual([RollenSystemRecht.PersonenVerwalten]);
      expect(rolleStore.getRollenForPersonenkontextCreation).toHaveBeenLastCalledWith({
        organisationId: organisation.id,
        limit: 25,
        rollenartForPerson: RollenArt.Lehr,
      });
      expect(personStore.getPersonenuebersichtById).not.toHaveBeenCalled();
    });
  });

  describe('successful creation with a Lernrolle', () => {
    async function setup(): Promise<Scenario & { klasse: Organisation; result: DBiamPersonResponse }> {
      const scenario: Scenario = await mountRoute(
        DoFactory.getTranslatedRolleWithAttrs({ rollenart: RollenArt.Lern, merkmale: [RollenMerkmal.KopersPflicht] }),
      );
      const { view, kontextStore, organisation, rolle }: Scenario = scenario;
      const klasse: Organisation = DoFactory.getOrganisation();
      const result: DBiamPersonResponse = DoFactory.getDBiamPersonResponse({
        dBiamPersonenkontextResponses: [organisation, klasse].map(
          (context: Organisation): DBiamPersonResponse['dBiamPersonenkontextResponses'][number] =>
            DoFactory.getDBiamPersonenkontextResponse({ organisationId: context.id, rolleId: rolle.value }),
        ),
      });
      vi.mocked(kontextStore.createPersonWithKontexte).mockImplementationOnce((): Promise<void> => {
        kontextStore.createdPersonWithKontext = result;
        return Promise.resolve();
      });
      await selectZuordnung(scenario);
      const klasseFilterVm: unknown = view
        .getComponent({ name: 'PersonenkontextCreate' })
        .getComponent({ ref: 'klasse-select' }).vm;
      (klasseFilterVm as { $emit: (event: 'update:selectedKlassen', value: Organisation) => void }).$emit(
        'update:selectedKlassen',
        klasse,
      );
      const form: Omit<VueWrapper, 'exists'> = view.getComponent({ name: 'PersonCreationForm' });
      await form.getComponent({ ref: 'vorname-input' }).setValue('Randy');
      await form.getComponent({ ref: 'familienname-input' }).setValue('Cena');
      await view.getComponent({ name: 'KopersInput' }).getComponent({ ref: 'kopersnr-input' }).setValue('23234');
      const button: HTMLButtonElement = view.get<HTMLButtonElement>(
        '[data-testid="person-creation-form-submit-button"]',
      ).element;
      await vi.waitFor((): void => expect(button.disabled).toBe(false));
      return { ...scenario, klasse, result };
    }

    test('saves both contexts and starts a fresh form on the same route', async (): Promise<void> => {
      const { view, router, kontextStore, organisation, rolle, klasse, result }: Awaited<ReturnType<typeof setup>> =
        await setup();
      await view.get('[data-testid="person-creation-form"]').trigger('submit');
      await vi.waitFor((): void => expect(view.find('[data-testid="person-success-text"]').exists()).toBe(true));
      expect(kontextStore.createPersonWithKontexte).toHaveBeenCalledExactlyOnceWith({
        vorname: 'Randy',
        familienname: 'Cena',
        personalnummer: '23234',
        befristung: undefined,
        createPersonenkontexte: [
          { organisationId: organisation.id, rolleId: rolle.value },
          { organisationId: klasse.id, rolleId: rolle.value },
        ],
      });
      expect(view.get('[data-testid="person-success-text"]').text()).toContain(result.person.name.vorname);
      expect(view.get('[data-testid="created-person-klasse"]').text()).toBe(klasse.name);
      await view.get('[data-testid="success-template-primary-button"]').trigger('click');
      await flushPromises();
      expect(router.currentRoute.value.name).toBe('create-person');
      expect(view.find('[data-testid="person-success-text"]').exists()).toBe(false);
      expect(view.getComponent({ name: 'PersonenkontextCreate' }).props('selectedOrganisation')).toBeUndefined();
    });
  });
});

import type { DBiamPersonResponse, OrganisationResponse } from '@/api-client/generated';
import PersonenkontextCreate from '@/components/admin/personen/PersonenkontextCreate.vue';
import routes from '@/router/routes';
import { useAuthStore, type AuthStore } from '@/stores/AuthStore';
import type { Organisation } from '@/stores/OrganisationStore';
import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
import {
  RollenArt,
  RollenSystemRecht,
  useRolleStore,
  type RolleStore,
  type TranslatedRolleWithAttrs,
} from '@/stores/RolleStore';
import { enableAutoUnmount, flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import { assert, type MockInstance } from 'vitest';
import { h, type VNode } from 'vue';
import { createMemoryHistory, createRouter, RouterView, type RouteRecordRaw, type Router } from 'vue-router';

enableAutoUnmount(afterEach);

const PERMISSION: RollenSystemRecht = RollenSystemRecht.EingeschraenktNeueBenutzerErstellen;
const SUBMIT: string = '[data-testid="person-creation-form-submit-button"]';
const FORM: string = '[data-testid="person-creation-form"]';
const FIRST_NAME: string = 'input[data-testid="vorname-input"], [data-testid="vorname-input"] input';
const LAST_NAME: string = 'input[data-testid="familienname-input"], [data-testid="familienname-input"] input';

type Scenario = {
  view: VueWrapper;
  router: Router;
  kontextStore: PersonenkontextStore;
  rolleStore: RolleStore;
  rolle: TranslatedRolleWithAttrs;
};

async function mountRoute(schule?: OrganisationResponse): Promise<Scenario> {
  document.body.innerHTML = '<div id="app"></div>';
  const authStore: AuthStore = useAuthStore();
  authStore.currentUser = schule
    ? DoFactory.getUserinfoResponse({
        personenkontexte: [
          DoFactory.getPersonenkontextRolleFieldsResponse({
            organisation: schule,
            rolle: DoFactory.getRollenSystemRechtServiceProviderIDResponse({ systemrechte: [PERMISSION] }),
          }),
        ],
      })
    : null;
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  kontextStore.$reset();
  vi.mocked(kontextStore.createPersonWithKontexte).mockReset();
  const rolleStore: RolleStore = useRolleStore();
  rolleStore.$reset();
  vi.mocked(rolleStore.getRollenForPersonenkontextCreation).mockClear();
  const rolle: TranslatedRolleWithAttrs = DoFactory.getTranslatedRolleWithAttrs({
    rollenart: RollenArt.Lehr,
    merkmale: [],
  });
  rolleStore.rollenForPersonenkontextCreation = [rolle];
  function destination(): VNode {
    return h('div');
  }
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      ...routes.filter((route: RouteRecordRaw): boolean => route.name === 'create-person-limited'),
      { name: 'person-management', path: '/admin/personen', component: { render: destination } },
      { name: 'person-details', path: '/admin/personen/:id', component: { render: destination } },
    ],
  });
  await router.push({ name: 'create-person-limited' });
  const view: VueWrapper = mount(RouterView, {
    attachTo: document.getElementById('app') || '',
    global: { plugins: [router] },
  });
  await flushPromises();
  return { view, router, kontextStore, rolleStore, rolle };
}

async function selectZuordnung({ view, rolle }: Scenario, organisation: Organisation): Promise<void> {
  const context: Omit<VueWrapper, 'exists'> = view.getComponent({ name: 'PersonenkontextCreate' });
  await context
    .getComponent({ ref: 'schulenFilter' })
    .getComponent({ ref: 'personenkontext-create-organisation-select' })
    .setValue(organisation);
  await flushPromises();
  await context.getComponent({ ref: 'rollen-select' }).setValue([rolle]);
  await flushPromises();
}

async function enterNames(view: VueWrapper): Promise<void> {
  const form: Omit<VueWrapper, 'exists'> = view.getComponent({ name: 'PersonCreationForm' });
  await form.getComponent({ ref: 'vorname-input' }).setValue('Randy');
  await form.getComponent({ ref: 'familienname-input' }).setValue('Cena');
  await flushPromises();
}

type SuccessfulCreation = Scenario & { result: DBiamPersonResponse };

async function createPerson(): Promise<SuccessfulCreation> {
  const scenario: Scenario = await mountRoute();
  const organisation: Organisation = DoFactory.getSchule();
  const result: DBiamPersonResponse = DoFactory.getDBiamPersonResponse({
    dBiamPersonenkontextResponses: [
      DoFactory.getDBiamPersonenkontextResponse({ organisationId: organisation.id, rolleId: scenario.rolle.value }),
    ],
  });
  vi.mocked(scenario.kontextStore.createPersonWithKontexte).mockImplementationOnce((): Promise<void> => {
    scenario.kontextStore.createdPersonWithKontext = result;
    return Promise.resolve();
  });
  await selectZuordnung(scenario, organisation);
  await enterNames(scenario.view);
  await scenario.view.get(FORM).trigger('submit');
  await vi.waitFor((): void => expect(scenario.view.find('[data-testid="person-success-text"]').exists()).toBe(true));
  return { ...scenario, result };
}

describe('LimitedPersonCreationView', () => {
  describe('labels and search permissions', () => {
    async function setup(): Promise<Scenario> {
      return mountRoute();
    }

    test('uses the existing labels and applies the limited permission to both searches', async (): Promise<void> => {
      const { view, rolleStore, ...scenario }: Scenario = await setup();
      expect(view.get('[data-testid="admin-headline"]').text()).toBe('Andere Person (neu anlegen)');
      expect(view.get('[data-testid="add-another-state-employee-headline"]').text()).toBe(
        'Andere Person (neu anlegen)',
      );
      expect(view.get('[data-testid="person-creation-form-discard-button"]').text()).toBe('Abbrechen');
      expect(view.get(SUBMIT).text()).toBe('Person anlegen');
      expect(
        view.getComponent(PersonenkontextCreate).getComponent({ ref: 'schulenFilter' }).props('systemrechteForSearch'),
      ).toEqual([PERMISSION]);
      const organisation: Organisation = DoFactory.getSchule();
      await selectZuordnung({ view, rolleStore, ...scenario }, organisation);
      expect(rolleStore.getRollenForPersonenkontextCreation).toHaveBeenLastCalledWith(
        expect.objectContaining({ organisationId: organisation.id, systemrecht: PERMISSION }),
      );
    });
  });

  describe('validation and rejected saves', () => {
    async function setup(): Promise<Scenario & { organisation: Organisation }> {
      const scenario: Scenario = await mountRoute();
      vi.mocked(scenario.kontextStore.createPersonWithKontexte).mockImplementationOnce((): Promise<void> => {
        scenario.kontextStore.errorCode = 'PERSONALNUMMER_NICHT_EINDEUTIG';
        return Promise.resolve();
      });
      return { ...scenario, organisation: DoFactory.getSchule() };
    }

    test('blocks invalid data and retains the selected Zuordnung and names after a failed save', async (): Promise<void> => {
      const scenario: Awaited<ReturnType<typeof setup>> = await setup();
      const { view, kontextStore, organisation, rolle }: Awaited<ReturnType<typeof setup>> = scenario;
      const button: HTMLButtonElement = view.get<HTMLButtonElement>(SUBMIT).element;
      expect(button.disabled).toBe(true);
      await selectZuordnung(scenario, organisation);
      await view.get(FORM).trigger('submit');
      await flushPromises();
      expect(kontextStore.createPersonWithKontexte).not.toHaveBeenCalled();

      await enterNames(view);
      await vi.waitFor((): void => expect(button.disabled).toBe(false));
      await view.get(FORM).trigger('submit');
      await flushPromises();
      expect(kontextStore.createPersonWithKontexte).toHaveBeenCalledExactlyOnceWith({
        vorname: 'Randy',
        familienname: 'Cena',
        personalnummer: undefined,
        befristung: undefined,
        createPersonenkontexte: [{ organisationId: organisation.id, rolleId: rolle.value }],
      });
      expect(view.get('[data-testid="person-creation-save-error-alert-title"]').text()).toBe(
        'KoPers.-Nr. nicht eindeutig',
      );
      expect(view.get<HTMLInputElement>(FIRST_NAME).element.value).toBe('Randy');
      expect(view.get<HTMLInputElement>(LAST_NAME).element.value).toBe('Cena');
      expect(view.getComponent(PersonenkontextCreate).props('selectedOrganisation')).toEqual(organisation);
      expect(view.getComponent(PersonenkontextCreate).props('selectedRollen')).toEqual([rolle]);
      await vi.waitFor((): void => expect(button.disabled).toBe(false));
    });
  });

  describe('successful creation', () => {
    async function setup(): Promise<SuccessfulCreation> {
      return createPerson();
    }

    test('shows the new person and takes the user to the details page', async (): Promise<void> => {
      const { view, router, result, rolle }: Awaited<ReturnType<typeof setup>> = await setup();
      expect(view.get('[data-testid="person-success-text"]').text()).toContain(result.person.name.vorname);
      expect(view.get('[data-testid="created-person-rolle"]').text()).toBe(rolle.title);
      const detailsButton: DOMWrapper<HTMLButtonElement> | undefined = view
        .findAll<HTMLButtonElement>('[data-testid="success-template-secondary-button"]')
        .find((button: DOMWrapper<HTMLButtonElement>): boolean => button.text() === 'Zur Gesamtübersicht');
      assert.isDefined(detailsButton);
      await detailsButton.trigger('click');
      await flushPromises();
      expect(router.currentRoute.value).toMatchObject({ name: 'person-details', params: { id: result.person.id } });
    });
  });

  describe('creating another person', () => {
    async function setup(): Promise<SuccessfulCreation> {
      return createPerson();
    }

    test('opens a clean form on the limited creation route', async (): Promise<void> => {
      const { view, router }: SuccessfulCreation = await setup();
      const push: MockInstance<Router['push']> = vi.spyOn(router, 'push');

      await view.get('[data-testid="success-template-primary-button"]').trigger('click');
      await flushPromises();

      expect(push).toHaveBeenCalledExactlyOnceWith({ name: 'create-person-limited' });
      expect(router.currentRoute.value.name).toBe('create-person-limited');
      expect(view.find('[data-testid="person-success-text"]').exists()).toBe(false);
      expect(view.getComponent(PersonenkontextCreate).props('selectedOrganisation')).toBeUndefined();
      expect(view.get<HTMLButtonElement>(SUBMIT).element.disabled).toBe(true);
    });
  });

  describe('returning to the form after a step-up error', () => {
    type StepUpScenario = Scenario & {
      push: MockInstance<Router['push']>;
      go: MockInstance<Router['go']>;
    };

    async function setup(): Promise<StepUpScenario> {
      const scenario: Scenario = await mountRoute();
      const push: StepUpScenario['push'] = vi.spyOn(scenario.router, 'push');
      const go: StepUpScenario['go'] = vi.spyOn(scenario.router, 'go').mockImplementation((): void => undefined);
      scenario.kontextStore.errorCode = 'REQUIRED_STEP_UP_LEVEL_NOT_MET';
      await flushPromises();
      return { ...scenario, push, go };
    }

    test('returns to the limited creation route and reloads it', async (): Promise<void> => {
      const { view, push, go }: StepUpScenario = await setup();
      expect(view.find(SUBMIT).exists()).toBe(false);

      await view.get('[data-testid$="alert-button"]').trigger('click');
      await flushPromises();

      expect(push).toHaveBeenCalledExactlyOnceWith({ name: 'create-person-limited' });
      expect(go).toHaveBeenCalledExactlyOnceWith(0);
    });
  });

  describe('autoselected Schule', () => {
    async function setup(): Promise<Scenario & { schule: OrganisationResponse }> {
      const schule: OrganisationResponse = DoFactory.getOrganisationResponse();
      return { ...(await mountRoute(schule)), schule };
    }

    test('allows leaving without a warning when only the school was autoselected', async (): Promise<void> => {
      const { view, router, schule }: Awaited<ReturnType<typeof setup>> = await setup();
      expect(view.getComponent(PersonenkontextCreate).props('selectedOrganisation')).toEqual(schule);
      await router.push({ name: 'person-management' });
      await flushPromises();
      expect(router.currentRoute.value.name).toBe('person-management');
    });
  });
});

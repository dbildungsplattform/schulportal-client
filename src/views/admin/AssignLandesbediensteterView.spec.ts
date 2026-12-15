import routes from '@/router/routes';
import { useAuthStore } from '@/stores/AuthStore';
import type { Organisation } from '@/stores/OrganisationStore';
import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
import { usePersonStore, type PersonLandesbediensteterSearchResponse, type PersonStore } from '@/stores/PersonStore';
import {
  RollenArt,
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
  personStore: PersonStore;
  kontextStore: PersonenkontextStore;
  rolleStore: RolleStore;
  schule: Organisation;
  rolle: TranslatedRolleWithAttrs;
};

async function mountRoute(person?: PersonLandesbediensteterSearchResponse): Promise<Scenario> {
  document.body.innerHTML = '<div id="app"></div>';
  useAuthStore().currentUser = null;
  const personStore: PersonStore = usePersonStore();
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();
  const rolleStore: RolleStore = useRolleStore();
  personStore.$reset();
  kontextStore.$reset();
  rolleStore.$reset();
  vi.mocked(personStore.getPersonenuebersichtById).mockReset();
  vi.mocked(kontextStore.zuordnenLandesbedienstete).mockReset();
  vi.mocked(rolleStore.getRollenForPersonenkontextCreation).mockReset();
  personStore.landesbediensteterToAssign = person ?? null;
  personStore.allLandesbedienstetePersonen = [DoFactory.getPersonLandesbediensteterSearchResponse()];
  const schule: Organisation = DoFactory.getSchule({ kennung: null });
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
      ...routes.filter((route: RouteRecordRaw): boolean => route.name === 'add-person-to-own-schule'),
      { name: 'search-person-limited', path: '/search', component: { render: destination } },
      { name: 'person-management', path: '/list', component: { render: destination } },
    ],
  });
  await router.push({ name: 'add-person-to-own-schule' });
  const view: VueWrapper = mount(RouterView, {
    attachTo: document.getElementById('app') || '',
    global: { plugins: [router] },
  });
  await flushPromises();
  return { view, router, personStore, kontextStore, rolleStore, schule, rolle };
}

function getContext(view: VueWrapper): Omit<VueWrapper, 'exists'> {
  return view.getComponent({ name: 'PersonenkontextCreate' });
}

async function selectSchule({ view, schule }: Scenario): Promise<void> {
  await getContext(view)
    .getComponent({ ref: 'schulenFilter' })
    .getComponent({ ref: 'personenkontext-create-organisation-select' })
    .setValue(schule);
  await flushPromises();
}

async function submitConfirmation(view: VueWrapper): Promise<HTMLButtonElement> {
  await view.get('[data-testid="person-creation-form"]').trigger('submit');
  return vi.waitUntil((): HTMLButtonElement | null =>
    document.querySelector('[data-testid="confirm-add-person-button"]'),
  );
}

describe('AssignLandesbediensteterView', () => {
  describe('direct access without a selected person', () => {
    async function setup(): Promise<Scenario> {
      return mountRoute();
    }

    test('does not use a stale search result and lets the user return to the search', async (): Promise<void> => {
      const { view, router, personStore, kontextStore }: Scenario = await setup();
      expect(personStore.getPersonenuebersichtById).not.toHaveBeenCalled();
      expect(view.get<HTMLButtonElement>('[data-testid="person-creation-form-submit-button"]').element.disabled).toBe(
        true,
      );
      await view.get('[data-testid="person-creation-form"]').trigger('submit');
      await flushPromises();
      expect(kontextStore.zuordnenLandesbedienstete).not.toHaveBeenCalled();

      await view.get('[data-testid="missing-state-employee-alert-button"]').trigger('click');
      await vi.waitFor((): void => expect(router.currentRoute.value.name).toBe('search-person-limited'));
    });
  });

  describe('searching for roles for the selected person', () => {
    async function setup(): Promise<
      Scenario & { person: PersonLandesbediensteterSearchResponse; availableRolle: TranslatedRolleWithAttrs }
    > {
      const person: PersonLandesbediensteterSearchResponse = DoFactory.getPersonLandesbediensteterSearchResponse();
      const scenario: Scenario = await mountRoute(person);
      const availableRolle: TranslatedRolleWithAttrs = DoFactory.getTranslatedRolleWithAttrs({
        rollenart: RollenArt.Lern,
      });
      scenario.rolleStore.rollenForPersonenkontextCreation = [scenario.rolle, availableRolle];
      scenario.personStore.personenuebersicht = DoFactory.getPersonenUebersicht(
        DoFactory.getPerson({ id: person.id }),
        [
          DoFactory.getZuordnung({
            sskId: scenario.schule.id,
            rolleId: scenario.rolle.value,
            rollenArt: RollenArt.Lehr,
          }),
        ],
      );
      await selectSchule(scenario);
      return { ...scenario, person, availableRolle };
    }

    test('uses the assignment permission and excludes roles already assigned at the selected school', async (): Promise<void> => {
      const { view, person, personStore, rolleStore, schule, availableRolle }: Awaited<ReturnType<typeof setup>> =
        await setup();
      expect(personStore.getPersonenuebersichtById).toHaveBeenCalledExactlyOnceWith(person.id);
      expect(getContext(view).getComponent({ ref: 'schulenFilter' }).props('systemrechteForSearch')).toEqual([
        RollenSystemRecht.LandesbediensteteSuchenUndHinzufuegen,
      ]);
      expect(rolleStore.getRollenForPersonenkontextCreation).toHaveBeenLastCalledWith({
        organisationId: schule.id,
        limit: 25,
        rollenartForPerson: RollenArt.Lehr,
      });
      expect(getContext(view).props()).toHaveProperty('rollen', [availableRolle]);
    });
  });

  describe('confirming and retrying an assignment', () => {
    async function setup(): Promise<Scenario & { person: PersonLandesbediensteterSearchResponse }> {
      const person: PersonLandesbediensteterSearchResponse = DoFactory.getPersonLandesbediensteterSearchResponse({
        vorname: 'John',
        familienname: 'Orton',
      });
      const scenario: Scenario = await mountRoute(person);
      const { kontextStore, schule, rolle, view }: Scenario = scenario;
      vi.mocked(kontextStore.zuordnenLandesbedienstete)
        .mockImplementationOnce((): Promise<void> => {
          kontextStore.errorCode = 'PERSONENKONTEXTE_UPDATE_ERROR';
          return Promise.resolve();
        })
        .mockImplementationOnce((): Promise<void> => {
          kontextStore.errorCode = '';
          kontextStore.updatedPersonenkontexte = DoFactory.getPersonenkontextUpdateResponse({
            dBiamPersonenkontextResponses: [
              DoFactory.getDBiamPersonenkontextResponse({
                personId: person.id,
                organisationId: schule.id,
                rolleId: rolle.value,
              }),
            ],
          });
          return Promise.resolve();
        });
      await selectSchule(scenario);
      await getContext(view).getComponent({ ref: 'rollen-select' }).setValue([rolle]);
      await flushPromises();
      return { ...scenario, person };
    }

    test('writes only after confirmation and retains the selection after a rejected write', async (): Promise<void> => {
      const { view, router, personStore, kontextStore, person, schule, rolle }: Awaited<ReturnType<typeof setup>> =
        await setup();
      const confirm: HTMLButtonElement = await submitConfirmation(view);
      expect(kontextStore.zuordnenLandesbedienstete).not.toHaveBeenCalled();
      expect(personStore.getPersonenuebersichtById).toHaveBeenCalledExactlyOnceWith(person.id);
      expect(document.querySelector('[data-testid="add-person-confirmation-text"]')?.textContent).toContain(
        person.username,
      );
      confirm.click();
      await flushPromises();

      expect(personStore.getPersonenuebersichtById).toHaveBeenCalledTimes(2);
      expect(personStore.getPersonenuebersichtById).toHaveBeenNthCalledWith(2, person.id);
      expect(kontextStore.zuordnenLandesbedienstete).toHaveBeenCalledExactlyOnceWith(
        [{ organisationId: schule.id, rolleId: rolle.value, befristung: undefined }],
        person.id,
        person.personalnummer,
      );
      expect(view.get('[data-testid="person-creation-save-error-alert-title"]').text()).toBe('Geänderte Daten');
      expect(getContext(view).props()).toHaveProperty('selectedOrganisation', schule);
      expect(getContext(view).props()).toHaveProperty('selectedRollen', [rolle]);

      (await submitConfirmation(view)).click();
      await flushPromises();
      expect(kontextStore.zuordnenLandesbedienstete).toHaveBeenCalledTimes(2);
      expect(personStore.getPersonenuebersichtById).toHaveBeenCalledTimes(3);
      expect(personStore.getPersonenuebersichtById).toHaveBeenNthCalledWith(3, person.id);
      expect(view.get('[data-testid="added-state-employee-organisation"]').text()).toBe(schule.name);
      await view.get('[data-testid="search-another-state-employee-button"]').trigger('click');
      await vi.waitFor((): void => expect(router.currentRoute.value.name).toBe('search-person-limited'));
    });

    test('does not save when refreshing the selected person fails', async (): Promise<void> => {
      const { view, personStore, kontextStore }: Awaited<ReturnType<typeof setup>> = await setup();
      vi.mocked(personStore.getPersonenuebersichtById).mockImplementationOnce(
        (): Promise<void> =>
          Promise.resolve().then((): void => {
            personStore.errorCode = 'UNSPECIFIED_ERROR';
          }),
      );

      (await submitConfirmation(view)).click();
      await flushPromises();

      expect(kontextStore.zuordnenLandesbedienstete).not.toHaveBeenCalled();
      expect(view.find('[data-testid="spsh-alert-button"]').exists()).toBe(true);
    });
  });

  describe('returning to the search after a step-up error', () => {
    async function setup(): Promise<Scenario> {
      const scenario: Scenario = await mountRoute(DoFactory.getPersonLandesbediensteterSearchResponse());
      await selectSchule(scenario);
      scenario.kontextStore.errorCode = 'REQUIRED_STEP_UP_LEVEL_NOT_MET';
      await flushPromises();
      return scenario;
    }

    test('discards the form before returning to the search and requesting a reload', async (): Promise<void> => {
      const { view, router }: Scenario = await setup();
      const reload: ReturnType<typeof vi.fn<Router['go']>> = vi.fn<Router['go']>();
      vi.spyOn(router, 'go').mockImplementation(reload);

      await view.get('[data-testid="spsh-alert-button"]').trigger('click');

      await vi.waitFor((): void => expect(reload).toHaveBeenCalledExactlyOnceWith(0));
      expect(router.currentRoute.value.name).toBe('search-person-limited');
    });
  });
});

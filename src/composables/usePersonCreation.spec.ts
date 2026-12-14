import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
import type { CreatePersonBodyParams } from '@/stores/PersonStore';
import { RollenArt, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
import type { PersonCreationValues } from '@/utils/validationPerson';
import { createTestingPinia, type TestingPinia } from '@pinia/testing';
import { DoFactory } from 'test/DoFactory';
import type { MockInstance } from 'vitest';
import { createApp, h, type App, type VNode } from 'vue';
import { createMemoryHistory, createRouter, routerKey, type Router } from 'vue-router';
import { PersonCreationFormRoute, usePersonCreation, type PersonCreationActions } from './usePersonCreation';

type Scenario = {
  actions: PersonCreationActions;
  kontextStore: PersonenkontextStore;
  router: Router;
};
type ReloadScenario = Scenario & { reload: MockInstance<Router['go']> };

async function createScenario(formRoute: PersonCreationFormRoute = 'create-person'): Promise<Scenario> {
  const destination: { render: () => VNode } = { render: (): VNode => h('div') };
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { name: 'create-person', path: '/create', component: destination },
      { name: 'create-person-limited', path: '/create-limited', component: destination },
      { name: 'person-management', path: '/persons', component: destination },
      { name: 'person-details', path: '/persons/:id', component: destination },
    ],
  });
  const pinia: TestingPinia = createTestingPinia();
  const app: App = createApp(destination).use(pinia).provide(routerKey, router);
  await router.push({ name: 'person-management' });
  const actions: PersonCreationActions = app.runWithContext((): PersonCreationActions => usePersonCreation(formRoute));

  return { actions, kontextStore: usePersonenkontextStore(pinia), router };
}

describe('usePersonCreation', () => {
  describe('saving a person with a Lernrolle', () => {
    async function setup(): Promise<Scenario & { values: PersonCreationValues }> {
      const scenario: Scenario = await createScenario();
      const person: ReturnType<typeof DoFactory.getPerson> = DoFactory.getPerson();
      const organisation: PersonCreationValues['organisation'] = DoFactory.getSchule();
      const values: PersonCreationValues = {
        organisation,
        rollen: [DoFactory.getTranslatedRolleWithAttrs({ rollenart: RollenArt.Lern })],
        klasse: DoFactory.getKlasse(organisation),
        vorname: person.name.vorname,
        familienname: person.name.familienname,
        personalnummer: '1234567',
        befristung: '30.06.2099',
      };
      scenario.kontextStore.errorCode = 'PERSONALNUMMER_NICHT_EINDEUTIG';

      return { ...scenario, values };
    }

    test('clears the previous error and sends school and class contexts with the formatted expiry', async (): Promise<void> => {
      const { actions, kontextStore, values }: Awaited<ReturnType<typeof setup>> = await setup();
      vi.mocked(kontextStore.createPersonWithKontexte).mockImplementationOnce((): Promise<void> => {
        expect(kontextStore.errorCode).toBe('');
        return Promise.resolve();
      });

      await actions.savePerson(values);

      const expected: CreatePersonBodyParams = {
        vorname: values.vorname,
        familienname: values.familienname,
        personalnummer: '1234567',
        befristung: new Date(2099, 6, 1).toISOString(),
        createPersonenkontexte: [
          { organisationId: values.organisation.id, rolleId: values.rollen[0]!.value },
          { organisationId: values.klasse!.id, rolleId: values.rollen[0]!.value },
        ],
      };
      expect(kontextStore.createPersonWithKontexte).toHaveBeenCalledExactlyOnceWith(expected);
    });
  });

  describe('saving without a Lernrolle', () => {
    async function setup(): Promise<Scenario & { values: PersonCreationValues; rollen: TranslatedRolleWithAttrs[] }> {
      const scenario: Scenario = await createScenario();
      const person: ReturnType<typeof DoFactory.getPerson> = DoFactory.getPerson();
      const organisation: PersonCreationValues['organisation'] = DoFactory.getSchule();
      const rollen: TranslatedRolleWithAttrs[] = [
        DoFactory.getTranslatedRolleWithAttrs({ rollenart: RollenArt.Lehr }),
        DoFactory.getTranslatedRolleWithAttrs({ rollenart: RollenArt.Lehr }),
      ];

      return {
        ...scenario,
        rollen,
        values: {
          organisation,
          rollen,
          klasse: DoFactory.getKlasse(organisation),
          vorname: person.name.vorname,
          familienname: person.name.familienname,
        },
      };
    }

    test('sends only school contexts and leaves optional fields unset', async (): Promise<void> => {
      const { actions, kontextStore, values, rollen }: Awaited<ReturnType<typeof setup>> = await setup();

      await actions.savePerson(values);

      expect(kontextStore.createPersonWithKontexte).toHaveBeenCalledExactlyOnceWith({
        vorname: values.vorname,
        familienname: values.familienname,
        personalnummer: undefined,
        befristung: undefined,
        createPersonenkontexte: [
          { organisationId: values.organisation.id, rolleId: rollen[0]!.value },
          { organisationId: values.organisation.id, rolleId: rollen[1]!.value },
        ],
      });
    });
  });

  describe('opening the person details and list', () => {
    async function setup(): Promise<Scenario & { personId: string }> {
      return { ...(await createScenario()), personId: DoFactory.getPerson().id };
    }

    test('opens the requested person and returns to the list', async (): Promise<void> => {
      const { actions, router, personId }: Awaited<ReturnType<typeof setup>> = await setup();
      await actions.openDetails(personId);
      expect(router.currentRoute.value).toMatchObject({ name: 'person-details', params: { id: personId } });

      await actions.openList();

      expect(router.currentRoute.value.name).toBe('person-management');
    });
  });

  describe('opening the configured creation form', () => {
    async function setup(): Promise<ReloadScenario> {
      const scenario: Scenario = await createScenario('create-person-limited');
      const reload: MockInstance<Router['go']> = vi
        .spyOn(scenario.router, 'go')
        .mockImplementation((): void => undefined);

      return { ...scenario, reload };
    }

    test('opens the limited form without reloading by default', async (): Promise<void> => {
      const { actions, router, reload }: Awaited<ReturnType<typeof setup>> = await setup();

      await actions.openForm();

      expect(router.currentRoute.value.name).toBe('create-person-limited');
      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('reloading the creation form', () => {
    async function setup(): Promise<ReloadScenario> {
      const scenario: Scenario = await createScenario();
      const reload: MockInstance<Router['go']> = vi.spyOn(scenario.router, 'go').mockImplementation((): void => {
        expect(scenario.router.currentRoute.value.name).toBe('create-person');
      });

      return { ...scenario, reload };
    }

    test('reloads only after navigating to the configured form', async (): Promise<void> => {
      const { actions, reload }: Awaited<ReturnType<typeof setup>> = await setup();

      await actions.openForm(true);

      expect(reload).toHaveBeenCalledExactlyOnceWith(0);
    });
  });
});

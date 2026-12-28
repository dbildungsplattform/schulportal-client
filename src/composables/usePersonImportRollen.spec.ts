import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { RollenArt, useRolleStore, type RolleStore, type RolleWithServiceProvidersResponse } from '@/stores/RolleStore';
import { DoFactory } from 'test/DoFactory';
import { defineComponent, h, ref, type Ref, type VNode } from 'vue';
import { usePersonImportRollen, type UsePersonImportRollenReturn } from './usePersonImportRollen';

enableAutoUnmount(afterEach);

type SetupOptions = {
  selectedSchule?: string | null;
  selectedRolle?: string | null;
  allRollen?: RolleWithServiceProvidersResponse[];
  totalRollen?: number;
};

type Setup = {
  rolleStore: RolleStore;
  selectedSchule: Ref<string | null>;
  selectedRolle: Ref<string | null>;
  result: UsePersonImportRollenReturn;
};

function setup(options: SetupOptions = {}): Setup {
  const rolleStore: RolleStore = useRolleStore();
  rolleStore.$reset();
  rolleStore.allRollen = options.allRollen ?? [];
  rolleStore.totalRollen = options.totalRollen ?? 0;

  const selectedSchule: Ref<string | null> = ref(options.selectedSchule ?? null);
  const selectedRolle: Ref<string | null> = ref(options.selectedRolle ?? null);
  const state: { result: UsePersonImportRollenReturn | null } = { result: null };

  mount(
    defineComponent({
      setup(): () => VNode {
        state.result = usePersonImportRollen(selectedSchule, selectedRolle);
        return (): VNode => h('div');
      },
    }),
  );

  if (state.result === null) {
    throw new Error('The person import roles composable was not initialized.');
  }

  return { rolleStore, selectedSchule, selectedRolle, result: state.result };
}

describe('usePersonImportRollen', () => {
  it('loads learner roles for the selected school and clears the selected role when the school changes', async () => {
    const schule: string = DoFactory.getSchule().id;
    const nextSchule: string = DoFactory.getSchule().id;
    const rolle: RolleWithServiceProvidersResponse = DoFactory.getRolleWithServiceProviders({ id: 'rolle-id' });
    const {
      rolleStore,
      selectedSchule,
      selectedRolle,
    }: Pick<Setup, 'rolleStore' | 'selectedSchule' | 'selectedRolle'> = setup({
      selectedSchule: schule,
      selectedRolle: rolle.id,
      allRollen: [rolle],
      totalRollen: 1,
    });

    await flushPromises();

    expect(rolleStore.getRollenAvailableForImport).toHaveBeenCalledWith({
      organisationId: schule,
      rollenarten: [RollenArt.Lern],
    });
    expect(rolleStore.allRollen).toEqual([]);
    expect(rolleStore.totalRollen).toBe(0);
    expect(selectedRolle.value).toBe(rolle.id);

    selectedSchule.value = nextSchule;
    await flushPromises();

    expect(rolleStore.getRollenAvailableForImport).toHaveBeenNthCalledWith(2, {
      organisationId: nextSchule,
      rollenarten: [RollenArt.Lern],
    });
    expect(selectedRolle.value).toBeNull();

    selectedRolle.value = rolle.id;
    selectedSchule.value = null;
    await flushPromises();

    expect(selectedRolle.value).toBeNull();
  });

  it('sorts roles by name and synchronizes the selected role', () => {
    const { result, rolleStore, selectedRolle }: Pick<Setup, 'result' | 'rolleStore' | 'selectedRolle'> = setup();
    const laterRolle: RolleWithServiceProvidersResponse = DoFactory.getRolleWithServiceProviders({
      id: 'later-rolle',
      name: 'Zebra',
    });
    const earlierRolle: RolleWithServiceProvidersResponse = DoFactory.getRolleWithServiceProviders({
      id: 'earlier-rolle',
      name: 'Alpha',
    });
    rolleStore.allRollen = [laterRolle, earlierRolle];

    expect(result.lernRollen.value).toEqual([earlierRolle, laterRolle]);

    selectedRolle.value = earlierRolle.id;
    expect(result.selectedRolleSelection.value).toEqual(earlierRolle);

    result.selectedRolleSelection.value = laterRolle;
    expect(selectedRolle.value).toBe(laterRolle.id);

    result.clearSelectedRolle();
    expect(selectedRolle.value).toBeNull();
  });
});

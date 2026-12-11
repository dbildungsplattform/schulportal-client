import {
  RollenArt,
  useRolleStore,
  type RolleStore,
  type RolleWithServiceProvidersResponse,
} from '@/stores/RolleStore';
import { DoFactory } from 'test/DoFactory';
import { flushPromises } from '@vue/test-utils';
import type { MockInstance } from 'vitest';
import { effectScope, ref, type EffectScope, type Ref } from 'vue';
import {
  useRollenForImportAutocomplete,
  type UseRollenForImportAutocompleteReturn,
} from './useRollenForImportAutocomplete';

type TestState = {
  result: UseRollenForImportAutocompleteReturn;
  rolleStore: RolleStore;
  scope: EffectScope;
  selectedRolle: Ref<string | undefined>;
  selectedSchule: Ref<string | undefined>;
};

function setup(schuleId: string | undefined, rolleId: string | undefined): TestState {
  const rolleStore: RolleStore = useRolleStore();
  rolleStore.$reset();
  const selectedSchule: Ref<string | undefined> = ref(schuleId);
  const selectedRolle: Ref<string | undefined> = ref(rolleId);
  const scope: EffectScope = effectScope();
  const result: UseRollenForImportAutocompleteReturn = scope.run(
    (): UseRollenForImportAutocompleteReturn => useRollenForImportAutocomplete(selectedSchule, selectedRolle),
  ) as UseRollenForImportAutocompleteReturn;

  return { result, rolleStore, scope, selectedRolle, selectedSchule };
}

describe('useRollenForImportAutocomplete', (): void => {
  it('loads learner roles for the initially selected school without clearing the selected role', async (): Promise<void> => {
    const state: TestState = setup('school-id', 'role-id');
    const getRollenAvailableForImportSpy: MockInstance = vi
      .spyOn(state.rolleStore, 'getRollenAvailableForImport')
      .mockResolvedValue();

    try {
      await flushPromises();

      expect(getRollenAvailableForImportSpy).toHaveBeenCalledOnce();
      expect(getRollenAvailableForImportSpy).toHaveBeenCalledWith({
        organisationId: 'school-id',
        rollenarten: [RollenArt.Lern],
      });
      expect(state.selectedRolle.value).toBe('role-id');
    } finally {
      state.scope.stop();
    }
  });

  it('reloads roles and clears the selected role when the school changes', async (): Promise<void> => {
    const state: TestState = setup('school-id', 'role-id');
    const getRollenAvailableForImportSpy: MockInstance = vi
      .spyOn(state.rolleStore, 'getRollenAvailableForImport')
      .mockResolvedValue();

    try {
      await flushPromises();
      getRollenAvailableForImportSpy.mockClear();

      state.selectedSchule.value = 'new-school-id';
      await flushPromises();

      expect(getRollenAvailableForImportSpy).toHaveBeenCalledOnce();
      expect(getRollenAvailableForImportSpy).toHaveBeenCalledWith({
        organisationId: 'new-school-id',
        rollenarten: [RollenArt.Lern],
      });
      expect(state.selectedRolle.value).toBeUndefined();
    } finally {
      state.scope.stop();
    }
  });

  it('clears the selection when the school is cleared and maps role choices for BaseFilter', async (): Promise<void> => {
    const state: TestState = setup(undefined, 'role-id');
    const role: RolleWithServiceProvidersResponse = DoFactory.getRolleWithServiceProviders({ id: 'role-id' });
    state.rolleStore.allRollen = [role];

    try {
      await flushPromises();

      expect(state.selectedRolle.value).toBeUndefined();
      expect(state.result.items.value).toEqual([{ value: role.id, title: role.name }]);

      state.result.selectedRolleSelection.value = state.result.items.value;
      expect(state.selectedRolle.value).toBe(role.id);
    } finally {
      state.scope.stop();
    }
  });
});

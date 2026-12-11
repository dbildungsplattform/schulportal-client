import type { RolleResponse } from '@/api-client/generated';
import { RollenArt, useRolleStore, type RolleStore } from '@/stores/RolleStore';
import type { TranslatedObject } from '@/types';
import { computed, ref, watch, type ComputedRef, type Ref, type WritableComputedRef } from 'vue';

export type UseRollenForImportAutocompleteReturn = {
  items: ComputedRef<TranslatedObject[]>;
  selectedRolleSelection: WritableComputedRef<TranslatedObject[]>;
  searchInput: Ref<string>;
};

export function useRollenForImportAutocomplete(
  selectedSchule: Ref<string | undefined>,
  selectedRolle: Ref<string | undefined>,
): UseRollenForImportAutocompleteReturn {
  const rolleStore: RolleStore = useRolleStore();
  const searchInput: Ref<string> = ref('');

  rolleStore.allRollen = [];
  rolleStore.totalRollen = 0;

  const items: ComputedRef<TranslatedObject[]> = computed((): TranslatedObject[] => {
    return rolleStore.allRollen
      .map((rolle: RolleResponse) => ({
        value: rolle.id,
        title: rolle.name,
      }))
      .sort((first: TranslatedObject, second: TranslatedObject): number => first.title.localeCompare(second.title));
  });

  const selectedRolleSelection: WritableComputedRef<TranslatedObject[]> = computed({
    get: (): TranslatedObject[] => {
      const selected: TranslatedObject | undefined = items.value.find(
        (rolle: TranslatedObject): boolean => rolle.value === selectedRolle.value,
      );
      return selected ? [selected] : [];
    },
    set: (selection: TranslatedObject[]): void => {
      selectedRolle.value = selection[0]?.value;
    },
  });

  watch(
    selectedSchule,
    async (newValue: string | undefined, oldValue: string | undefined): Promise<void> => {
      if (newValue) {
        await rolleStore.getRollenAvailableForImport({
          organisationId: newValue,
          rollenarten: [RollenArt.Lern],
        });

        if (oldValue !== undefined) {
          selectedRolle.value = undefined;
        }
      } else {
        selectedRolle.value = undefined;
      }
    },
    { immediate: true },
  );

  return { items, selectedRolleSelection, searchInput };
}

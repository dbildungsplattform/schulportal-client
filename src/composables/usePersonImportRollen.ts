import { RollenArt, useRolleStore, type RolleStore, type RolleWithServiceProvidersResponse } from '@/stores/RolleStore';
import { computed, onMounted, ref, watch, type ComputedRef, type Ref, type WritableComputedRef } from 'vue';

export type UsePersonImportRollenReturn = {
  lernRollen: ComputedRef<RolleWithServiceProvidersResponse[]>;
  searchInput: Ref<string>;
  selectedRolleSelection: WritableComputedRef<RolleWithServiceProvidersResponse | null>;
  clearSelectedRolle: () => void;
};

export function usePersonImportRollen(
  selectedSchule: Ref<string | null>,
  selectedRolle: Ref<string | null>,
): UsePersonImportRollenReturn {
  const rolleStore: RolleStore = useRolleStore();

  const lernRollen: ComputedRef<RolleWithServiceProvidersResponse[]> = computed(
    (): RolleWithServiceProvidersResponse[] =>
      [...rolleStore.allRollen].sort(
        (first: RolleWithServiceProvidersResponse, second: RolleWithServiceProvidersResponse): number =>
          first.name.localeCompare(second.name),
      ),
  );
  const searchInput: Ref<string> = ref('');
  const selectedRolleSelection: WritableComputedRef<RolleWithServiceProvidersResponse | null> = computed({
    get: (): RolleWithServiceProvidersResponse | null =>
      lernRollen.value.find((rolle: RolleWithServiceProvidersResponse): boolean => rolle.id === selectedRolle.value) ??
      null,
    set: (selection: RolleWithServiceProvidersResponse | null): void => {
      selectedRolle.value = selection?.id ?? null;
    },
  });

  watch(
    selectedSchule,
    async (newValue: string | null, oldValue: string | null | undefined): Promise<void> => {
      if (newValue && newValue !== oldValue) {
        await rolleStore.getRollenAvailableForImport({
          organisationId: newValue,
          rollenarten: [RollenArt.Lern],
        });

        if (oldValue !== undefined) {
          selectedRolle.value = null;
        }
      } else if (!newValue) {
        selectedRolle.value = null;
      }
    },
    { immediate: true },
  );

  onMounted((): void => {
    rolleStore.allRollen = [];
    rolleStore.totalRollen = 0;
  });

  function clearSelectedRolle(): void {
    selectedRolle.value = null;
  }

  return { lernRollen, searchInput, selectedRolleSelection, clearSelectedRolle };
}

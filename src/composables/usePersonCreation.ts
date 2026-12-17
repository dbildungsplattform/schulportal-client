import type { DbiamCreatePersonenkontextBodyParams } from '@/api-client/generated';
import { usePersonenkontextStore, type PersonenkontextStore } from '@/stores/PersonenkontextStore';
import type { CreatePersonBodyParams } from '@/stores/PersonStore';
import { RollenArt, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
import { formatDateToISO } from '@/utils/date';
import type { PersonCreationValues } from '@/utils/validationPerson';
import { useRouter, type Router } from 'vue-router';

export type PersonCreationActions = {
  savePerson: (values: PersonCreationValues) => Promise<void>;
  openList: () => Promise<void>;
  openDetails: (id: string) => Promise<void>;
  openForm: (reload?: boolean) => Promise<void>;
};
export type PersonCreationFormRoute = 'create-person' | 'create-person-limited';

export function usePersonCreation(formRoute: PersonCreationFormRoute): PersonCreationActions {
  const router: Router = useRouter();
  const kontextStore: PersonenkontextStore = usePersonenkontextStore();

  async function savePerson(values: PersonCreationValues): Promise<void> {
    kontextStore.errorCode = '';
    const organisationIds: string[] = [values.organisation.id];
    if (
      values.klasse &&
      values.rollen.some((rolle: TranslatedRolleWithAttrs): boolean => rolle.rollenart === RollenArt.Lern)
    ) {
      organisationIds.push(values.klasse.id);
    }
    const payload: CreatePersonBodyParams = {
      familienname: values.familienname,
      vorname: values.vorname,
      personalnummer: values.personalnummer,
      befristung: values.befristung ? formatDateToISO(values.befristung) : undefined,
      createPersonenkontexte: organisationIds.flatMap(
        (organisationId: string): DbiamCreatePersonenkontextBodyParams[] =>
          values.rollen.map(
            (rolle: TranslatedRolleWithAttrs): DbiamCreatePersonenkontextBodyParams => ({
              organisationId,
              rolleId: rolle.value,
            }),
          ),
      ),
    };
    await kontextStore.createPersonWithKontexte(payload);
  }

  async function openList(): Promise<void> {
    await router.push({ name: 'person-management' });
  }

  async function openDetails(id: string): Promise<void> {
    await router.push({ name: 'person-details', params: { id } });
  }

  async function openForm(reload: boolean = false): Promise<void> {
    await router.push({ name: formRoute });
    if (reload) {
      router.go(0);
    }
  }

  return { savePerson, openList, openDetails, openForm };
}

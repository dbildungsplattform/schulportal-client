import type { Organisation } from '@/stores/OrganisationStore';
import { RollenArt, RollenMerkmal, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
import { isBefristungspflichtRolle } from '@/utils/befristung';
import { isValidDate, notInPast } from '@/utils/date';
import { DDMMYYYY, DIN_91379A, NO_LEADING_TRAILING_SPACES } from '@/utils/validation';
import { toTypedSchema } from '@vee-validate/yup';
import type { TypedSchema } from 'vee-validate';
import type { Composer } from 'vue-i18n';
import {
  type AnyObject,
  array,
  type ArraySchema,
  mixed,
  object,
  type ObjectSchema,
  string,
  type StringSchema,
} from 'yup';

export type PersonCreationValues = {
  organisation: Organisation;
  rollen: TranslatedRolleWithAttrs[];
  vorname: string;
  familienname: string;
  klasse?: Organisation;
  personalnummer?: string;
  befristung?: string;
};

function zuordnungSchema(t: Composer['t']): ObjectSchema<{
  selectedOrganisation: Organisation;
  selectedRollen?: TranslatedRolleWithAttrs[];
  selectedKlasse?: string;
  selectedBefristung?: string;
}> {
  return object({
    selectedOrganisation: mixed<Organisation>().required(t('admin.organisation.rules.organisation.required')),
    selectedRollen: array(mixed<TranslatedRolleWithAttrs>().required(t('admin.rolle.rules.rolle.required'))).when(
      'selectedOrganisation',
      {
        is: (organisation: Organisation | undefined): boolean => !!organisation,
        then: (
          schema: ArraySchema<TranslatedRolleWithAttrs[] | undefined, AnyObject, undefined, ''>,
        ): ArraySchema<TranslatedRolleWithAttrs[], AnyObject, undefined, ''> =>
          schema.min(1, t('admin.rolle.rules.rolle.required')).required(t('admin.rolle.rules.rolle.required')),
      },
    ),
    selectedKlasse: string().when('selectedRollen', {
      is: (rollen: TranslatedRolleWithAttrs[] | undefined): boolean =>
        !!rollen?.some((rolle: TranslatedRolleWithAttrs): boolean => rolle.rollenart === RollenArt.Lern),
      then: (schema: StringSchema): StringSchema => schema.required(t('admin.klasse.rules.klasse.required')),
    }),
    selectedBefristung: string()
      .test('notInPast', t('admin.befristung.rules.pastDateNotAllowed'), notInPast)
      .test('isValidDate', t('admin.befristung.rules.invalidDateNotAllowed'), isValidDate)
      .matches(DDMMYYYY, t('admin.befristung.rules.format'))
      .test(
        'conditionalRequired',
        t('admin.befristung.rules.required'),
        async function (value: string | undefined): Promise<boolean> {
          const {
            selectedRollen,
            selectedBefristungOption,
          }: {
            selectedRollen?: TranslatedRolleWithAttrs[];
            selectedBefristungOption?: string;
          } = this.parent as { selectedRollen?: TranslatedRolleWithAttrs[]; selectedBefristungOption?: string };
          return (
            selectedBefristungOption !== undefined || !!value || !(await isBefristungspflichtRolle(selectedRollen))
          );
        },
      ),
  });
}

export function zuordnungValidation(t: Composer['t']): TypedSchema {
  return toTypedSchema(zuordnungSchema(t));
}

export function personCreationValidation(t: Composer['t'], hasNoKopersNr: () => boolean | undefined): TypedSchema {
  return toTypedSchema(
    zuordnungSchema(t).shape({
      selectedVorname: string()
        .matches(DIN_91379A, t('admin.person.rules.vorname.matches'))
        .matches(NO_LEADING_TRAILING_SPACES, t('admin.person.rules.vorname.noLeadingTrailingSpaces'))
        .min(2, t('admin.person.rules.vorname.min'))
        .required(t('admin.person.rules.vorname.required')),
      selectedFamilienname: string()
        .matches(DIN_91379A, t('admin.person.rules.familienname.matches'))
        .matches(NO_LEADING_TRAILING_SPACES, t('admin.person.rules.familienname.noLeadingTrailingSpaces'))
        .min(2, t('admin.person.rules.familienname.min'))
        .required(t('admin.person.rules.familienname.required')),
      selectedKopersNr: string()
        .matches(NO_LEADING_TRAILING_SPACES, t('admin.person.rules.kopersNr.noLeadingTrailingSpaces'))
        .when('selectedRollen', {
          is: (rollen: TranslatedRolleWithAttrs[] | undefined): boolean =>
            !!rollen?.some(
              (rolle: TranslatedRolleWithAttrs): boolean => !!rolle.merkmale?.includes(RollenMerkmal.KopersPflicht),
            ) && !hasNoKopersNr(),
          then: (schema: StringSchema): StringSchema => schema.required(t('admin.person.rules.kopersNr.required')),
        }),
    }),
  );
}

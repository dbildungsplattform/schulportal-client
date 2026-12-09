import i18n from '@/plugins/i18n';
import type { Organisation } from '@/stores/OrganisationStore';
import { RollenArt, RollenMerkmal, type TranslatedRolleWithAttrs } from '@/stores/RolleStore';
import { DoFactory } from 'test/DoFactory';
import type { TypedSchema } from 'vee-validate';
import { personCreationValidation, zuordnungValidation } from './validationPerson';

type AssignmentValues = {
  selectedOrganisation: Organisation;
  selectedRollen: TranslatedRolleWithAttrs[];
};
type ParseResult = Awaited<ReturnType<TypedSchema['parse']>>;

function assignmentValues(rollenart: RollenArt, merkmale: RollenMerkmal[] = []): AssignmentValues {
  return {
    selectedOrganisation: DoFactory.getSchule(),
    selectedRollen: [DoFactory.getTranslatedRolleWithAttrs({ rollenart, merkmale })],
  };
}

describe('ValidationPerson', (): void => {
  describe('when assigning an existing person with short names and no KoPers number', (): void => {
    function setup(): {
      schema: TypedSchema;
      values: AssignmentValues & { selectedVorname: string; selectedFamilienname: string };
    } {
      return {
        schema: zuordnungValidation(i18n.global.t),
        values: {
          ...assignmentValues(RollenArt.Lehr, [RollenMerkmal.KopersPflicht]),
          selectedVorname: 'A',
          selectedFamilienname: 'B',
        },
      };
    }

    it('accepts the assignment without validating personal data', async (): Promise<void> => {
      const { schema, values }: ReturnType<typeof setup> = setup();
      const result: ParseResult = await schema.parse(values);

      expect(result.errors).toEqual([]);
    });
  });

  describe('when a learner role is selected without a class', (): void => {
    function setup(): { assignment: TypedSchema; creation: TypedSchema; values: AssignmentValues } {
      return {
        assignment: zuordnungValidation(i18n.global.t),
        creation: personCreationValidation(i18n.global.t, (): boolean => false),
        values: assignmentValues(RollenArt.Lern),
      };
    }

    it('requires a class in both schemas', async (): Promise<void> => {
      const { assignment, creation, values }: ReturnType<typeof setup> = setup();
      const expectedError: ParseResult['errors'][number] = {
        path: 'selectedKlasse',
        errors: [i18n.global.t('admin.klasse.rules.klasse.required')],
      };

      expect((await assignment.parse(values)).errors).toEqual([expectedError]);
      expect(
        (await creation.parse({ ...values, selectedVorname: 'Anna', selectedFamilienname: 'Meyer' })).errors,
      ).toEqual([expectedError]);
    });
  });

  describe('when creating a person with short names', (): void => {
    function setup(): { schema: TypedSchema; values: AssignmentValues } {
      return {
        schema: personCreationValidation(i18n.global.t, (): boolean => false),
        values: assignmentValues(RollenArt.Lehr),
      };
    }

    it('rejects both names', async (): Promise<void> => {
      const { schema, values }: ReturnType<typeof setup> = setup();
      const result: ParseResult = await schema.parse({
        ...values,
        selectedVorname: 'A',
        selectedFamilienname: 'B',
      });

      expect(result.errors).toHaveLength(2);
      expect(result.errors).toContainEqual({
        path: 'selectedVorname',
        errors: [i18n.global.t('admin.person.rules.vorname.min')],
      });
      expect(result.errors).toContainEqual({
        path: 'selectedFamilienname',
        errors: [i18n.global.t('admin.person.rules.familienname.min')],
      });
    });
  });

  describe('when creating a person with a KoPers role but no number', (): void => {
    function setup(): { schema: TypedSchema; values: AssignmentValues } {
      return {
        schema: personCreationValidation(i18n.global.t, (): boolean => false),
        values: assignmentValues(RollenArt.Lehr, [RollenMerkmal.KopersPflicht]),
      };
    }

    it('requires a KoPers number', async (): Promise<void> => {
      const { schema, values }: ReturnType<typeof setup> = setup();
      const result: ParseResult = await schema.parse({
        ...values,
        selectedVorname: 'Anna',
        selectedFamilienname: 'Meyer',
      });

      expect(result.errors).toEqual([
        {
          path: 'selectedKopersNr',
          errors: [i18n.global.t('admin.person.rules.kopersNr.required')],
        },
      ]);
    });
  });

  describe('when creating a person with a KoPers role and an explicit no-number selection', (): void => {
    function setup(): { schema: TypedSchema; values: AssignmentValues } {
      return {
        schema: personCreationValidation(i18n.global.t, (): boolean => true),
        values: assignmentValues(RollenArt.Lehr, [RollenMerkmal.KopersPflicht]),
      };
    }

    it('accepts the form without a KoPers number', async (): Promise<void> => {
      const { schema, values }: ReturnType<typeof setup> = setup();
      const result: ParseResult = await schema.parse({
        ...values,
        selectedVorname: 'Anna',
        selectedFamilienname: 'Meyer',
      });

      expect(result.errors).toEqual([]);
    });
  });
});

import { type Organisation } from '@/stores/OrganisationStore';
import { type Personendatensatz } from '@/stores/PersonStore';
import type { Person } from '@/stores/types/Person';
import { formatDateToISO } from '@/utils/date';
import { formatLockedUntil, type UserLock } from '@/utils/lock';
import { enableAutoUnmount, mount, VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import { expect, test, type Mock } from 'vitest';
import { nextTick, type Component, type ComponentInstance } from 'vue';
import PersonLock from './PersonLock.vue';

enableAutoUnmount(afterEach);

const parentOrganisationen: Array<Organisation> = [DoFactory.getSchule(), DoFactory.getSchule()];

type FormatOrganisationName = (organisation: Organisation) => string;
type OnLockUser = (lockingOrgId: string, date: string | undefined, isExistingLockToBeEdited: boolean) => void;

type SetupOptions = {
  locked: boolean;
  intersectingOrganisations: Array<Organisation>;
  errorCode?: string;
  manualLock?: UserLock;
};

type SetupResult = {
  wrapper: VueWrapper<ComponentInstance<typeof PersonLock>>;
  formatOrganisationName: Mock<FormatOrganisationName>;
  onLockUser: Mock<OnLockUser>;
};

function getPersonendatensatz(locked: boolean, manualLock?: UserLock): Personendatensatz {
  const person: Person = DoFactory.getPerson({
    isLocked: locked,
  });
  if (locked) {
    person.userLock.push(manualLock ?? DoFactory.getUserLock());
  }
  return { person };
}

function setup({ locked, intersectingOrganisations, errorCode = '', manualLock }: SetupOptions): SetupResult {
  document.body.innerHTML = `
    <div>
      <div id="app"></div>
    </div>
  `;
  const formatOrganisationName: Mock<FormatOrganisationName> = vi.fn((organisation: Organisation) =>
    organisation.kennung ? `${organisation.kennung} (${organisation.name})` : organisation.name,
  );
  const onLockUser: Mock<OnLockUser> = vi.fn();
  const wrapper: VueWrapper<ComponentInstance<typeof PersonLock>> = mount(PersonLock, {
    attachTo: document.getElementById('app') || '',
    props: {
      disabled: false,
      errorCode,
      person: getPersonendatensatz(locked, manualLock),
      adminId: 'adminid',
      formatOrganisationName,
      intersectingOrganisations: new Set(intersectingOrganisations),
      onOnLockUser: onLockUser,
    },
    global: {
      components: {
        PersonLock: PersonLock as Component,
      },
    },
  });
  return { wrapper, formatOrganisationName, onLockUser };
}

async function openDialog(wrapper: VueWrapper<ComponentInstance<typeof PersonLock>>): Promise<void> {
  wrapper.get('[data-testid="open-lock-dialog-button"]').trigger('click');
  await nextTick();
}

function getInfoText(): Element | null {
  return document.querySelector('[data-testid="lock-user-info-text"]');
}

function getSelectElement(): HTMLDivElement | null {
  return document.querySelector('[data-testid="schule-select"]');
}

function getLockButton(): HTMLButtonElement | null {
  return document.querySelector('[data-testid="person-lock-card"] [data-testid="lock-user-button"]');
}

function getEditLockButton(): HTMLButtonElement | null {
  return document.querySelector('[data-testid="person-lock-card"] [data-testid="edit-user-lock-button"]');
}

function getExpiryInput(): HTMLInputElement | null {
  return document.querySelector('[data-testid="person-lock-card"] [data-testid="befristung-input"] input');
}

function getBefristetRadioButton(): HTMLInputElement | null {
  return document.querySelector(
    '[data-testid="person-lock-card"] [data-testid="befristet-radio-button"] input[type="radio"]',
  );
}

function getUnbefristetRadioButton(): HTMLInputElement | null {
  return document.querySelector(
    '[data-testid="person-lock-card"] [data-testid="unbefristet-radio-button"] input[type="radio"]',
  );
}

function getErrorText(): HTMLSpanElement | null {
  return document.querySelector('[data-testid="error-text"]');
}

describe('Lock user', () => {
  describe('with one organisation', () => {
    const intersectingOrganisation: Organisation = parentOrganisationen[0]!;

    test('it opens the dialog', async () => {
      const { wrapper, formatOrganisationName }: SetupResult = setup({
        locked: false,
        intersectingOrganisations: [intersectingOrganisation],
      });
      expect(getInfoText()).toBeNull();

      await openDialog(wrapper);

      expect(getInfoText()).not.toBeNull();
      let selectDiv: HTMLDivElement | null = getSelectElement();
      expect(selectDiv).not.toBeNull();

      const button: HTMLButtonElement | null = getLockButton();
      expect(button).not.toBeNull();
      expect(button!.attributes.getNamedItem('disabled')?.value).toBeUndefined();

      expect(formatOrganisationName).toHaveBeenCalledWith(intersectingOrganisation);

      selectDiv = getSelectElement();
      expect(selectDiv).not.toBeNull();

      expect(selectDiv!.textContent).toContain(formatOrganisationName(intersectingOrganisation));
    });

    test('it triggers the lock function', async () => {
      const { wrapper }: SetupResult = setup({
        locked: false,
        intersectingOrganisations: [intersectingOrganisation],
      });
      await openDialog(wrapper);

      const button: HTMLButtonElement | null = getLockButton();
      expect(button).not.toBeNull();
      button!.click();

      // emitArgs always undefined even when Code is executed -> because of validation?
      // const emitArgs: Array<unknown> | undefined = wrapper?.emitted()['onLockUser'];

      // expect(emitArgs).toBeDefined();
      // expect(emitArgs![0]).toStrictEqual([person.person.id, !person.person.isLocked, intersectingOrganisation.id]);
    });
  });

  describe('with two organisationen', () => {
    test('it opens the dialog', async () => {
      const { wrapper, formatOrganisationName }: SetupResult = setup({
        locked: false,
        intersectingOrganisations: parentOrganisationen,
      });
      expect(getInfoText()).toBeNull();

      await openDialog(wrapper);

      expect(getInfoText()).not.toBeNull();
      const selectDiv: HTMLDivElement | null = getSelectElement();
      expect(selectDiv).not.toBeNull();

      const disabledButton: HTMLButtonElement | null = getLockButton();
      expect(disabledButton).not.toBeNull();
      expect(disabledButton!.attributes.getNamedItem('disabled')?.value).toBeDefined();

      expect(formatOrganisationName).toHaveBeenCalledTimes(parentOrganisationen.length);

      selectDiv!.click();
      await nextTick();
      // TODO: figure out a way to select an item

      // parentOrganisationen.forEach((org: Organisation) => {
      //   expect(document.body.textContent).toContain(formatOrganisationName(org));
      // });

      const enabledButton: HTMLButtonElement | null = getLockButton();
      expect(enabledButton).not.toBeNull();
      //expect(enabledButton!.attributes.getNamedItem('disabled')?.value).toBeUndefined();
    });

    test.skip('it triggers the lock function', async () => {
      const { wrapper }: SetupResult = setup({
        locked: false,
        intersectingOrganisations: parentOrganisationen,
      });
      await openDialog(wrapper);

      // TODO: select item
      // ...
      //const selectedOrganisationId: string = '...';
      const button: HTMLButtonElement | null = getLockButton();
      expect(button).not.toBeNull();
      button!.click();

      // emitArgs always undefined even when Code is executed -> because of validation?
      // const emitArgs: Array<unknown> | undefined = wrapper?.emitted()['onLockUser'];
      // expect(emitArgs).toBeDefined();
      // expect(emitArgs![0]).toStrictEqual([person.person.id, !person.person.isLocked, selectedOrganisationId]);
    });
  });
});

describe('Unlock user', () => {
  const setupLocked = (): SetupResult =>
    setup({ locked: true, intersectingOrganisations: parentOrganisationen.slice(0, 1) });

  test('it opens the dialog', async () => {
    const { wrapper }: SetupResult = setupLocked();
    expect(getInfoText()).toBeNull();

    await openDialog(wrapper);

    expect(getInfoText()).not.toBeNull();
    const selectElement: HTMLDivElement | null = getSelectElement();
    expect(selectElement).toBeNull();

    const button: HTMLButtonElement | null = getLockButton();
    expect(button).not.toBeNull();
    expect(button!.attributes.getNamedItem('disabled')?.value).toBeUndefined();
  });

  test('it triggers the unlock function', async () => {
    const { wrapper }: SetupResult = setupLocked();
    await openDialog(wrapper);

    const button: HTMLButtonElement | null = getLockButton();
    expect(button).not.toBeNull();
    button!.click();

    await nextTick();

    // const emitArgs: Array<unknown> | undefined = wrapper?.emitted()['onLockUser'];
    // expect(emitArgs).toBeDefined();
    // expect(emitArgs![0]).toStrictEqual([person.person.id, !person.person.isLocked, person.person.userLock?.locked_by]);
    await nextTick();
  });
});

describe('Edit user lock expiry', () => {
  const intersectingOrganisations: Array<Organisation> = parentOrganisationen.slice(0, 1);

  test('it prefills and submits the existing expiry date', async () => {
    const lockedUntil: Date = new Date('2030-06-16T00:00:00.000Z');
    const manualLock: UserLock = DoFactory.getUserLock({ lockedUntil });
    const expectedDate: string = formatLockedUntil(lockedUntil);
    const { wrapper, onLockUser }: SetupResult = setup({
      locked: true,
      intersectingOrganisations,
      manualLock,
    });

    await openDialog(wrapper);
    const editButton: HTMLButtonElement | null = getEditLockButton();
    expect(editButton).not.toBeNull();
    editButton!.click();
    await nextTick();

    const expiryInput: HTMLInputElement | null = getExpiryInput();
    const befristetRadioButton: HTMLInputElement | null = getBefristetRadioButton();
    expect(expiryInput).not.toBeNull();
    expect(expiryInput?.value).toBe(expectedDate);
    expect(befristetRadioButton?.checked).toBe(true);

    const submitButton: HTMLButtonElement | null = getLockButton();
    expect(submitButton).not.toBeNull();
    submitButton!.click();

    // vee-validate debounces schema validation, so the submit handler runs after a timer
    await vi.waitFor(() =>
      expect(onLockUser).toHaveBeenCalledWith(manualLock.lockedBy, formatDateToISO(expectedDate), true),
    );
  });

  test('it selects unlimited and submits without an expiry', async () => {
    const manualLock: UserLock = DoFactory.getUserLock({ lockedUntil: undefined });
    const { wrapper, onLockUser }: SetupResult = setup({
      locked: true,
      intersectingOrganisations,
      manualLock,
    });

    await openDialog(wrapper);
    const editButton: HTMLButtonElement | null = getEditLockButton();
    expect(editButton).not.toBeNull();
    editButton!.click();
    await nextTick();

    const unbefristetRadioButton: HTMLInputElement | null = getUnbefristetRadioButton();
    expect(unbefristetRadioButton?.checked).toBe(true);
    expect(getExpiryInput()).toBeNull();

    const submitButton: HTMLButtonElement | null = getLockButton();
    expect(submitButton).not.toBeNull();
    submitButton!.click();

    await vi.waitFor(() => expect(onLockUser).toHaveBeenCalledWith(manualLock.lockedBy, undefined, true));
  });
});

describe.each([
  ['locking', false],
  ['unlocking', true],
])('Error handling for %s', (_testTitle: string, locked: boolean) => {
  describe('if an error occurs', () => {
    test('it displays an error message', async () => {
      const { wrapper }: SetupResult = setup({
        locked,
        intersectingOrganisations: parentOrganisationen.slice(0, 1),
        errorCode: 'TEST_ERROR',
      });
      await openDialog(wrapper);

      const errorText: HTMLSpanElement | null = getErrorText();
      expect(errorText).not.toBeNull();
      expect(errorText?.textContent).toContain(
        `Der Benutzer konnte nicht ${locked ? 'entsperrt' : 'gesperrt'} werden.`,
      );
    });
  });

  describe('if no error occurs', () => {
    test('it displays no error message', async () => {
      const { wrapper }: SetupResult = setup({
        locked,
        intersectingOrganisations: parentOrganisationen.slice(0, 1),
      });
      await openDialog(wrapper);

      const errorText: HTMLSpanElement | null = getErrorText();
      expect(errorText).toBeNull();
    });
  });
});

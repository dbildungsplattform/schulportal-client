import { enableAutoUnmount, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import ZuordnungConfirmationDialog from './ZuordnungConfirmationDialog.vue';

type ConfirmationDialogSetup = { wrapper: VueWrapper<InstanceType<typeof ZuordnungConfirmationDialog>> };

describe('ZuordnungConfirmationDialog', () => {
  enableAutoUnmount(afterEach);

  const setup = (): ConfirmationDialogSetup => {
    const wrapper: VueWrapper<InstanceType<typeof ZuordnungConfirmationDialog>> = mount(ZuordnungConfirmationDialog, {
      attachTo: document.body,
      props: {
        modelValue: true,
        header: 'Confirmation',
        confirmButtonTestId: 'confirmation-button',
      },
      slots: {
        message: 'Confirmation message',
      },
      global: {
        stubs: {
          VDialog: { template: '<div><slot /></div>' },
        },
      },
    });
    return { wrapper };
  };

  test('it shows Nein before Ja and emits the corresponding actions', async () => {
    const { wrapper }: ConfirmationDialogSetup = setup();

    const buttons: DOMWrapper<Element>[] = wrapper
      .findAll('button')
      .filter((button: DOMWrapper<Element>) => ['Ja', 'Nein'].includes(button.text()));
    expect(buttons.map((button: DOMWrapper<Element>) => button.text())).toEqual(['Nein', 'Ja']);

    await buttons[0]?.trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
    expect(wrapper.emitted('confirm')).toBeUndefined();

    await wrapper.get('[data-testid="confirmation-button"]').trigger('click');
    expect(wrapper.emitted('confirm')).toHaveLength(1);
    expect(wrapper.emitted('cancel')).toHaveLength(1);
  });

  test('it emits cancel when the card is closed', async () => {
    const { wrapper }: ConfirmationDialogSetup = setup();

    await wrapper.get('[data-testid="close-layout-card-button"]').trigger('click');

    expect(wrapper.emitted('cancel')).toHaveLength(1);
    expect(wrapper.emitted('confirm')).toBeUndefined();
  });
});

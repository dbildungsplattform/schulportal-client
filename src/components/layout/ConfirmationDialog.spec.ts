import { DOMWrapper, enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import type { Mock } from 'vitest';
import { h } from 'vue';
import ConfirmationDialog from './ConfirmationDialog.vue';

enableAutoUnmount(afterEach);

type TestState = {
  wrapper: VueWrapper;
  body: DOMWrapper<Element>;
  onCancel: Mock;
  onConfirm: Mock;
};

function setup(): TestState {
  document.body.innerHTML = '<div id="app"></div>';
  const onCancel: Mock = vi.fn();
  const onConfirm: Mock = vi.fn();
  const mountedWrapper: unknown = mount(ConfirmationDialog, {
    attachTo: document.getElementById('app') || '',
    props: {
      modelValue: true,
      titleId: 'operation-confirmation-title',
    },
    slots: {
      title: '<span>Confirm operation</span>',
      default: '<span>Confirm the operation?</span>',
      actions: (): ReturnType<typeof h>[] => [
        h('button', { 'data-testid': 'operation-cancel', onClick: onCancel }, 'Cancel'),
        h('button', { 'data-testid': 'operation-confirm', onClick: onConfirm }, 'Continue'),
      ],
    },
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper, body: new DOMWrapper(document.body), onCancel, onConfirm };
}

describe('ConfirmationDialog', (): void => {
  it('renders the title, content and actions slots with an accessible title', (): void => {
    const { body }: TestState = setup();

    expect(body.get('[role="dialog"]').attributes('aria-labelledby')).toBe('operation-confirmation-title');
    expect(body.get('#operation-confirmation-title').text()).toBe('Confirm operation');
    expect(body.text()).toContain('Confirm the operation?');
    expect(body.get('[data-testid="operation-confirm"]').text()).toBe('Continue');
    expect(body.get('[data-testid="operation-cancel"]').text()).toBe('Cancel');
  });

  it('allows the caller to handle each action', async (): Promise<void> => {
    const { wrapper, body, onCancel, onConfirm }: TestState = setup();

    await body.get('[data-testid="operation-cancel"]').trigger('click');
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
    await body.get('[data-testid="operation-confirm"]').trigger('click');
    expect(onConfirm).toHaveBeenCalledOnce();
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('closes via the layout card close button', async (): Promise<void> => {
    const { wrapper, body, onCancel, onConfirm }: TestState = setup();

    await body.get('[data-testid="close-layout-card-button"]').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]]);
    expect(onCancel).not.toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

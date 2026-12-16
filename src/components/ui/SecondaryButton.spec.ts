import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import type { Mock } from 'vitest';
import SecondaryButton from './SecondaryButton.vue';

enableAutoUnmount(afterEach);

type TestState = {
  wrapper: VueWrapper;
  onClick: Mock;
};

function setup(disabled: boolean = false): TestState {
  document.body.innerHTML = '<div id="app"></div>';
  const onClick: Mock = vi.fn();
  const mountedWrapper: unknown = mount(SecondaryButton, {
    attachTo: document.getElementById('app') || '',
    attrs: { disabled, 'data-testid': 'action', onClick },
    slots: { default: 'Cancel' },
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper, onClick };
}

describe('SecondaryButton', (): void => {
  it('renders the label and forwards attributes and clicks', async (): Promise<void> => {
    const { wrapper, onClick }: TestState = setup();
    const button: ReturnType<VueWrapper['get']> = wrapper.get('[data-testid="action"]');

    expect(button.text()).toBe('Cancel');
    expect(button.classes()).toContain('secondary');
    await button.trigger('click');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('forwards the disabled state', async (): Promise<void> => {
    const { wrapper, onClick }: TestState = setup(true);
    const button: ReturnType<VueWrapper['get']> = wrapper.get('[data-testid="action"]');

    expect(button.attributes()).toHaveProperty('disabled');
    await button.trigger('click');
    expect(onClick).not.toHaveBeenCalled();
  });
});

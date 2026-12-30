import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import ExpandableSection from './ExpandableSection.vue';

enableAutoUnmount(afterEach);

type TestState = {
  wrapper: VueWrapper;
};

function setup(isOpen: boolean, disabled: boolean = false): TestState {
  document.body.innerHTML = '<div id="app"></div>';
  const mountedWrapper: unknown = mount(ExpandableSection, {
    attachTo: document.getElementById('app') || '',
    props: {
      modelValue: isOpen,
      title: 'Section title',
      toggleLabel: 'Toggle section',
      disabled,
      testIdBase: 'section',
    },
    slots: { default: '<span>Section content</span>' },
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper };
}

describe('ExpandableSection', (): void => {
  it('updates the open state and retains the slot content when closed', async (): Promise<void> => {
    const { wrapper }: TestState = setup(false);
    const toggle: ReturnType<VueWrapper['get']> = wrapper.get('[data-testid="section-toggle-button"]');
    const content: ReturnType<VueWrapper['get']> = wrapper.get('[data-testid="section-content"]');

    expect(wrapper.get('[data-testid="section-headline"]').text()).toBe('Section title');
    expect(toggle.attributes('aria-label')).toBe('Toggle section');
    expect(toggle.attributes('aria-expanded')).toBe('false');
    expect(content.isVisible()).toBe(false);
    expect(content.text()).toBe('Section content');

    await toggle.trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[true]]);
    await wrapper.setProps({ modelValue: true });
    expect(toggle.attributes('aria-expanded')).toBe('true');
    expect(content.isVisible()).toBe(true);

    await toggle.trigger('click');
    expect(wrapper.emitted('update:modelValue')).toEqual([[true], [false]]);
    await wrapper.setProps({ modelValue: false });
    expect(content.isVisible()).toBe(false);
    expect(content.text()).toBe('Section content');
  });

  it('prevents toggling when disabled', async (): Promise<void> => {
    const { wrapper }: TestState = setup(true, true);
    const toggle: ReturnType<VueWrapper['get']> = wrapper.get('[data-testid="section-toggle-button"]');

    expect(toggle.attributes()).toHaveProperty('disabled');
    await toggle.trigger('click');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    expect(wrapper.get('[data-testid="section-content"]').isVisible()).toBe(true);
  });
});

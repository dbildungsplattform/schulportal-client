import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import ProgressLinear from './ProgressLinear.vue';

enableAutoUnmount(afterEach);

type TestState = {
  wrapper: VueWrapper;
};

function setup(modelValue: number): TestState {
  document.body.innerHTML = '<div id="app"></div>';
  const mountedWrapper: unknown = mount(ProgressLinear, {
    attachTo: document.getElementById('app') || '',
    attrs: {
      'aria-label': 'Bulk operation progress',
      'data-testid': 'bulk-operation-progress',
    },
    props: { modelValue },
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper };
}

describe('ProgressLinear', (): void => {
  it('renders the progress value as a rounded percentage', (): void => {
    const { wrapper }: TestState = setup(42.1);

    expect(wrapper.text()).toContain('43%');
  });

  it('forwards accessibility and test attributes', (): void => {
    const { wrapper }: TestState = setup(0);

    expect(wrapper.attributes('aria-label')).toBe('Bulk operation progress');
    expect(wrapper.attributes('data-testid')).toBe('bulk-operation-progress');
  });
});

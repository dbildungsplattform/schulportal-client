import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import BulkOperationProgress from './BulkOperationProgress.vue';

enableAutoUnmount(afterEach);

type TestState = {
  wrapper: VueWrapper;
};

function setup(isRunning: boolean, successMessage: string | null): TestState {
  document.body.innerHTML = '<div id="app"></div>';
  const mountedWrapper: unknown = mount(BulkOperationProgress, {
    attachTo: document.getElementById('app') || '',
    props: {
      title: 'Operation',
      isRunning,
      progress: isRunning ? 50 : 100,
      successMessage,
      testIdBase: 'operation',
    },
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper };
}

describe('BulkOperationProgress', (): void => {
  it('shows the running notice and progress without a finish button', (): void => {
    const { wrapper }: TestState = setup(true, 'Operation succeeded');

    expect(wrapper.text()).toContain('Bitte den Browser während der Bearbeitung nicht schließen!');
    expect(wrapper.text()).not.toContain('Operation succeeded');
    expect(wrapper.get('[data-testid="operation-notice"] .mdi-alert-circle-outline').classes()).toContain('mr-2');
    expect(wrapper.find('[data-testid="operation-success-icon"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="operation-progress"]').attributes('aria-valuenow')).toBe('50');
    expect(wrapper.get('[data-testid="operation-progress"]').attributes('aria-label')).toBe('Operation');
    expect(wrapper.find('[data-testid="operation-finish"]').exists()).toBe(false);
  });

  it('updates the running status in place on success and emits finish', async (): Promise<void> => {
    const { wrapper }: TestState = setup(true, 'Operation succeeded');
    const status: string = 'output[data-testid="operation-status"]';
    const output: Element = wrapper.get(status).element;

    await wrapper.setProps({ isRunning: false, progress: 100 });

    expect(wrapper.get(status).element).toBe(output);
    expect(wrapper.get(status).text()).toBe('Operation succeeded');
    expect(wrapper.get('[data-testid="operation-success"]').text()).toBe('Operation succeeded');
    expect(wrapper.get('[data-testid="operation-success-icon"]').classes()).toContain('mdi-check-circle');
    await wrapper.get('[data-testid="operation-finish"]').trigger('click');
    expect(wrapper.emitted('finish')).toHaveLength(1);
  });

  it('does not show success or a built-in error at 100% without a success message', (): void => {
    const { wrapper }: TestState = setup(false, null);

    expect(wrapper.get('[data-testid="operation-progress"]').attributes('aria-valuenow')).toBe('100');
    expect(wrapper.find('[data-testid="operation-success"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="operation-finish"]').exists()).toBe(true);
  });
});

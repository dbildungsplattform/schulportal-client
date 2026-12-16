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
      progress: 50,
      successMessage,
      failureMessage: 'Operation failed',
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
    expect(wrapper.get('[data-testid="operation-progress"]').attributes('aria-valuenow')).toBe('50');
    expect(wrapper.get('[data-testid="operation-progress"]').attributes('aria-label')).toBe('Operation');
    expect(wrapper.find('[data-testid="operation-finish"]').exists()).toBe(false);
  });

  it('shows the success message and emits finish', async (): Promise<void> => {
    const { wrapper }: TestState = setup(false, 'Operation succeeded');

    expect(wrapper.get('[data-testid="operation-success"]').text()).toBe('Operation succeeded');
    await wrapper.get('[data-testid="operation-finish"]').trigger('click');
    expect(wrapper.emitted('finish')).toHaveLength(1);
  });

  it('shows the failure message when no operation succeeded', (): void => {
    const { wrapper }: TestState = setup(false, null);

    expect(wrapper.text()).toContain('Operation failed');
    expect(wrapper.find('[data-testid="operation-success"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="operation-finish"]').exists()).toBe(true);
  });
});

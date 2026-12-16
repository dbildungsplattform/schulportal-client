import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import WarningIcon from './WarningIcon.vue';

enableAutoUnmount(afterEach);

function setup(): VueWrapper {
  document.body.innerHTML = '<div id="app"></div>';
  return mount(WarningIcon, {
    attachTo: document.getElementById('app') || '',
  });
}

describe('WarningIcon', (): void => {
  it('renders a decorative warning icon', (): void => {
    const wrapper: VueWrapper = setup();
    const icon: ReturnType<VueWrapper['get']> = wrapper.get('[data-testid="warning-icon"]');

    expect(icon.classes()).toContain('mdi-alert-circle-outline');
    expect(icon.attributes('aria-hidden')).toBe('true');
  });
});

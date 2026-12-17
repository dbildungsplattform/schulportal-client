import { enableAutoUnmount, mount } from '@vue/test-utils';
import WarningIcon from './WarningIcon.vue';

enableAutoUnmount(afterEach);

type WarningIconWrapper = ReturnType<typeof mount<typeof WarningIcon>>;

function setup(): WarningIconWrapper {
  return mount(WarningIcon);
}

describe('WarningIcon', (): void => {
  it('renders a decorative warning icon', (): void => {
    const wrapper: WarningIconWrapper = setup();
    const icon: ReturnType<WarningIconWrapper['get']> = wrapper.get('[data-testid="warning-icon"]');

    expect(icon.classes()).toContain('mdi-alert-circle-outline');
    expect(icon.attributes('aria-hidden')).toBe('true');
  });
});

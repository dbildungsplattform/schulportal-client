import { enableAutoUnmount, mount } from '@vue/test-utils';
import WarningIcon from './WarningIcon.vue';

enableAutoUnmount(afterEach);

describe('WarningIcon', (): void => {
  test('renders a decorative warning icon', (): void => {
    expect(mount(WarningIcon).get('.mdi-alert-circle-outline').attributes('aria-hidden')).toBe('true');
  });
});

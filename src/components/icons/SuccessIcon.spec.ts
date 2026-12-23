import { enableAutoUnmount, mount } from '@vue/test-utils';
import SuccessIcon from './SuccessIcon.vue';

enableAutoUnmount(afterEach);

describe('SuccessIcon', (): void => {
  test('renders a checkmark with the success icon test ID', (): void => {
    expect(mount(SuccessIcon).get('[data-testid="success-icon"]').classes()).toContain('mdi-check-circle');
  });
});

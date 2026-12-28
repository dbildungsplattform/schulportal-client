import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import type { ComponentInstance } from 'vue';
import { VDivider } from 'vuetify/components';
import Divider from './Divider.vue';

enableAutoUnmount(afterEach);

const setup = (): { wrapper: VueWrapper<ComponentInstance<typeof Divider>> } => {
  const wrapper: VueWrapper<ComponentInstance<typeof Divider>> = mount(Divider);

  return { wrapper };
};

describe('Divider', (): void => {
  test('it preserves the divider styling', (): void => {
    const { wrapper }: { wrapper: VueWrapper<ComponentInstance<typeof Divider>> } = setup();

    expect(wrapper.getComponent(VDivider).props('color')).toBe('#E5EAEF');
    expect(wrapper.getComponent(VDivider).props('thickness')).toBe('6');
    expect(wrapper.get('[data-testid="divider"]').classes()).toEqual(
      expect.arrayContaining(['border-opacity-100', 'rounded', 'my-6']),
    );
  });
});

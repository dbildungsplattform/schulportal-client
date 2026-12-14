import type { RolleResponse } from '@/stores/RolleStore';
import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import { DoFactory } from 'test/DoFactory';
import BaseFilter from './BaseFilter.vue';

type Setup = {
  wrapper: VueWrapper;
  rolle: RolleResponse;
};

type Slots = Partial<Record<'prepend-item' | 'selection', string>>;

type AutocompleteSlots = {
  'prepend-item'?: () => unknown;
};

enableAutoUnmount(afterEach);

function setup(multiple: boolean, slots?: Slots): Setup {
  document.body.innerHTML = '<div id="app"></div>';
  const rolle: RolleResponse = DoFactory.getRolleResponse();
  const mountedWrapper: unknown = mount(BaseFilter, {
    attachTo: document.getElementById('app') || '',
    props: {
      id: 'rolle-select',
      testId: 'rolle-select',
      allowMultipleSelect: multiple,
      items: [rolle],
      itemValue: 'id',
      itemTitle: 'name',
      placeholder: 'Rolle',
      hideDetails: true,
      modelValue: [],
      search: '',
    },
    slots,
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper, rolle };
}

describe('BaseFilter', () => {
  test.each([true, false])('synchronizes selection and search when multiple is %s', async (multiple: boolean) => {
    const { wrapper, rolle }: Setup = setup(multiple);
    const autocomplete: VueWrapper = wrapper.findComponent({ name: 'v-autocomplete' });
    const selection: RolleResponse | RolleResponse[] = multiple ? [rolle] : rolle;

    await autocomplete.setValue(selection);
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([[rolle]]);
    expect(wrapper.emitted('selectionChanged')?.at(-1)).toEqual([[rolle]]);

    autocomplete.vm.$emit('update:search', 'Lehrer');
    expect(wrapper.emitted('update:search')?.at(-1)).toEqual(['Lehrer']);

    await wrapper.setProps({ modelValue: [rolle], search: 'Lehrer' });
    expect(autocomplete.props()).toMatchObject({ modelValue: selection, search: 'Lehrer' });

    await wrapper.setProps({ modelValue: [], search: '' });
    expect(autocomplete.props()).toMatchObject({ modelValue: multiple ? [] : null, search: '' });
  });

  test.each([true, false])('normalizes clearing when multiple is %s', async (multiple: boolean) => {
    const { wrapper, rolle }: Setup = setup(multiple);
    const autocomplete: VueWrapper = wrapper.findComponent({ name: 'v-autocomplete' });
    await wrapper.setProps({ modelValue: [rolle] });

    await autocomplete.setValue(null);
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([[]]);
    expect(wrapper.emitted('selectionChanged')?.at(-1)).toEqual([[]]);
  });

  it('updates the displayed selection when multiple mode changes', async () => {
    const { wrapper, rolle }: Setup = setup(true);
    const autocomplete: VueWrapper = wrapper.findComponent({ name: 'v-autocomplete' });
    await wrapper.setProps({ modelValue: [rolle] });
    expect(autocomplete.props()).toMatchObject({ modelValue: [rolle] });

    await wrapper.setProps({ allowMultipleSelect: false });
    expect(autocomplete.props()).toMatchObject({ modelValue: rolle });

    await wrapper.setProps({ allowMultipleSelect: true });
    expect(autocomplete.props()).toMatchObject({ modelValue: [rolle] });
  });

  it('keeps filter styling by default and allows opting out', async () => {
    const { wrapper, rolle }: Setup = setup(true);
    await wrapper.setProps({ modelValue: [rolle] });
    expect(wrapper.classes()).toContain('filter-dropdown');
    expect(wrapper.classes()).toContain('selected');

    await wrapper.setProps({ filterStyle: false });
    expect(wrapper.classes()).not.toContain('filter-dropdown');
    expect(wrapper.classes()).not.toContain('selected');
  });

  it('forwards clear and focus events', () => {
    const { wrapper }: Setup = setup(true);
    const autocomplete: VueWrapper = wrapper.findComponent({ name: 'v-autocomplete' });

    autocomplete.vm.$emit('click:clear');
    expect(wrapper.emitted('clearSelectedItems')).toHaveLength(1);

    autocomplete.vm.$emit('update:focused', true);
    autocomplete.vm.$emit('update:focused', false);
    expect(wrapper.emitted('update:focused')).toEqual([[true], [false]]);
  });

  it('renders the prepend-item and selection slots', async () => {
    const { wrapper, rolle }: Setup = setup(true, {
      'prepend-item': 'Prepend content',
      selection: 'Custom selection',
    });
    await wrapper.setProps({ modelValue: [rolle] });

    const autocomplete: VueWrapper = wrapper.findComponent({ name: 'v-autocomplete' });
    const slots: AutocompleteSlots = autocomplete.vm.$slots;
    slots['prepend-item']?.();
    expect(autocomplete.vm.$slots).toHaveProperty('prepend-item');
    expect(autocomplete.vm.$slots).toHaveProperty('selection');
  });
});

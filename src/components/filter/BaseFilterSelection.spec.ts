import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import BaseFilterSelection from './BaseFilterSelection.vue';

type Setup = {
  wrapper: VueWrapper;
};

enableAutoUnmount(afterEach);

function setup(props: {
  summarizeSelection?: boolean;
  index: number;
  itemTitle: string;
  selectedCount: number;
  summaryI18nKey: string;
}): Setup {
  document.body.innerHTML = '<div id="app"></div>';
  const mountedWrapper: unknown = mount(BaseFilterSelection, {
    attachTo: document.getElementById('app') || '',
    props,
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper };
}

describe('BaseFilterSelection', () => {
  it('renders the item title for a single summarized selection', () => {
    const { wrapper }: Setup = setup({
      summarizeSelection: true,
      index: 0,
      itemTitle: 'Lehrkraft',
      selectedCount: 1,
      summaryI18nKey: 'admin.rolle.rollenSelected',
    });

    expect(wrapper.findComponent({ name: 'v-chip' }).text()).toBe('Lehrkraft');
  });

  it('renders the summary only for the first summarized selection', () => {
    const { wrapper }: Setup = setup({
      summarizeSelection: true,
      index: 0,
      itemTitle: 'Lehrkraft',
      selectedCount: 2,
      summaryI18nKey: 'admin.rolle.rollenSelected',
    });

    expect(wrapper.text()).toContain('2 Rollen ausgewählt');
  });

  it('renders no summary or item title for later summarized selections', () => {
    const { wrapper }: Setup = setup({
      summarizeSelection: true,
      index: 1,
      itemTitle: 'Lehrkraft',
      selectedCount: 2,
      summaryI18nKey: 'admin.rolle.rollenSelected',
    });

    expect(wrapper.text()).toBe('');
  });

  it('renders a chip with the item title when summarizing is disabled', () => {
    const { wrapper }: Setup = setup({
      summarizeSelection: false,
      index: 0,
      itemTitle: 'Lehrkraft',
      selectedCount: 2,
      summaryI18nKey: 'admin.rolle.rollenSelected',
    });

    expect(wrapper.findComponent({ name: 'v-chip' }).text()).toBe('Lehrkraft');
  });
});

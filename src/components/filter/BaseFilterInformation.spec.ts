import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import BaseFilterInformation from './BaseFilterInformation.vue';

type Setup = {
  wrapper: VueWrapper;
};

enableAutoUnmount(afterEach);

function setup(props: {
  isLoading?: boolean;
  summaryI18nKey: string;
  count?: number;
}): Setup {
  document.body.innerHTML = '<div id="app"></div>';
  const mountedWrapper: unknown = mount(BaseFilterInformation, {
    attachTo: document.getElementById('app') || '',
    props,
  });
  const wrapper: VueWrapper = mountedWrapper as VueWrapper;
  return { wrapper };
}

describe('BaseFilterInformation', () => {
  it('renders a loading indicator while loading', () => {
    const { wrapper }: Setup = setup({
      isLoading: true,
      summaryI18nKey: 'admin.rolle.rollenFound',
      count: 2,
    });

    expect(wrapper.findComponent({ name: 'v-progress-circular' }).exists()).toBe(true);
    expect(wrapper.find('.filter-header').exists()).toBe(false);
  });

  it('renders the singular result summary', () => {
    const { wrapper }: Setup = setup({
      isLoading: false,
      summaryI18nKey: 'admin.rolle.rollenFound',
      count: 1,
    });

    expect(wrapper.find('.filter-header').text()).toBe('1 Rolle gefunden');
  });

  it('renders the plural result summary', () => {
    const { wrapper }: Setup = setup({
      isLoading: false,
      summaryI18nKey: 'admin.rolle.rollenFound',
      count: 2,
    });

    expect(wrapper.find('.filter-header').text()).toBe('2 Rollen gefunden');
  });

  it('defaults to loading false and count zero', () => {
    const { wrapper }: Setup = setup({
      summaryI18nKey: 'admin.rolle.rollenFound',
    });

    expect(wrapper.findComponent({ name: 'v-progress-circular' }).exists()).toBe(false);
    expect(wrapper.find('.filter-header').text()).toBe('0 Rollen gefunden');
  });
});

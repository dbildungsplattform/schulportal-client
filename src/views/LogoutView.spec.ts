import router from '@/router';
import { useAuthStore, type AuthStore } from '@/stores/AuthStore';
import { useMasterDataStore, type MasterDataStore } from '@/stores/MasterDataStore';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import LogoutView from './LogoutView.vue';

describe('LogoutView', () => {
  let wrapper: VueWrapper | null = null;
  let authStore: AuthStore;
  let masterDataStore: MasterDataStore;

  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
    document.body.innerHTML = '<div id="app"></div>';
    authStore = useAuthStore();
    authStore.$reset();
    vi.mocked(authStore.logout).mockReset();
    vi.mocked(authStore.initializeAuthStatus).mockClear();
    masterDataStore = useMasterDataStore();
    masterDataStore.$reset();
    vi.mocked(masterDataStore.initialise).mockClear();
  });

  afterEach(() => {
    wrapper?.unmount();
    vi.restoreAllMocks();
  });

  it('should submit logout without initializing authentication or master data for an unknown user', async () => {
    await router.push({ name: 'logout' });
    wrapper = mount(LogoutView, {
      attachTo: document.getElementById('app') || '',
      global: { plugins: [router] },
    });
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('logout');
    expect(authStore.isAuthenticated).toBe(false);
    expect(authStore.initializeAuthStatus).not.toHaveBeenCalled();
    expect(masterDataStore.initialise).not.toHaveBeenCalled();
    expect(authStore.logout).toHaveBeenCalledOnce();
  });
});

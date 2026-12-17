import router from '@/router';
import routes from '@/router/routes';
import { useAuthStore, type AuthStore } from '@/stores/AuthStore';
import { useMasterDataStore, type MasterDataStore } from '@/stores/MasterDataStore';
import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { h } from 'vue';
import { RouterView, type RouteLocationNormalized, type RouteRecordRaw } from 'vue-router';
import { VApp } from 'vuetify/components';

type LogoutSetup = {
  authStore: AuthStore;
  masterDataStore: MasterDataStore;
};

function setup(): LogoutSetup {
  vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
  document.body.innerHTML = '<div id="app"></div>';

  const authStore: AuthStore = useAuthStore();
  authStore.$reset();
  vi.mocked(authStore.logout).mockReset();
  vi.mocked(authStore.initializeAuthStatus).mockClear();
  vi.mocked(authStore.setLoggingOut).mockReset();
  vi.mocked(authStore.setLoggingOut).mockImplementation((isLoggingOut: boolean): void => {
    authStore.isLoggingOut = isLoggingOut;
  });

  const masterDataStore: MasterDataStore = useMasterDataStore();
  masterDataStore.$reset();
  vi.mocked(masterDataStore.initialise).mockClear();

  return { authStore, masterDataStore };
}

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.restoreAllMocks();
});

describe('LogoutView', () => {
  it('should wait for confirmation on a direct visit and allow retry after a failed logout', async () => {
    const { authStore, masterDataStore }: LogoutSetup = setup();
    vi.mocked(authStore.logout).mockImplementationOnce((): Promise<void> => {
      authStore.logoutErrorCode = 'LOGOUT_FAILED';
      return Promise.resolve();
    });

    await router.push({ name: 'logout' });
    const wrapper: VueWrapper = mount(VApp, {
      attachTo: document.getElementById('app') || '',
      global: { plugins: [router] },
      slots: { default: h(RouterView) },
    });
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('logout');
    expect(authStore.isAuthenticated).toBe(false);
    expect(authStore.initializeAuthStatus).not.toHaveBeenCalled();
    expect(masterDataStore.initialise).not.toHaveBeenCalled();
    expect(authStore.logout).not.toHaveBeenCalled();

    await wrapper.get('[data-testid="confirm-logout-button"]').trigger('click');
    await flushPromises();
    expect(authStore.logout).toHaveBeenCalledOnce();
    expect(wrapper.get('[data-testid="logout-error-alert"]').isVisible()).toBe(true);

    await wrapper.get('[data-testid="confirm-logout-button"]').trigger('click');
    expect(authStore.logout).toHaveBeenCalledTimes(2);
  });

  it('should restore 401 redirects when a router guard cancels logout after leave guards', async () => {
    const { authStore }: LogoutSetup = setup();
    await router.replace({ name: 'login-error' });
    const removeGuard: () => void = router.beforeResolve((to: RouteLocationNormalized): boolean => {
      if (to.name === 'logout') {
        expect(authStore.isLoggingOut).toBe(true);
        return false;
      }
      return true;
    });

    try {
      await router.push({ name: 'logout' });

      expect(router.currentRoute.value.name).toBe('login-error');
      expect(authStore.isLoggingOut).toBe(false);
      expect(authStore.logout).not.toHaveBeenCalled();
    } finally {
      removeGuard();
    }
  });

  it('should clear logout suppression when the logout view cannot be loaded', async () => {
    const { authStore }: LogoutSetup = setup();
    await router.replace({ name: 'login-error' });
    const logoutRoute: RouteRecordRaw = routes.find((route: RouteRecordRaw): boolean => route.name === 'logout')!;
    const loadError: Error = new Error('Logout view could not be loaded');
    router.addRoute({
      name: 'logout',
      path: logoutRoute.path,
      component: (): Promise<never> => Promise.reject(loadError),
    });

    try {
      await expect(router.push({ name: 'logout' })).rejects.toBe(loadError);

      expect(router.currentRoute.value.name).toBe('login-error');
      expect(authStore.isLoggingOut).toBe(false);
    } finally {
      router.addRoute(logoutRoute);
    }
  });
});

import router from '@/router';
import { enableAutoUnmount, flushPromises, mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { h } from 'vue';
import { RouterView } from 'vue-router';
import { VApp } from 'vuetify/components';
import { useAuthStore, type AuthStore } from '@/stores/AuthStore';

type UnknownUserErrorSetup = {
  wrapper: VueWrapper;
  authStore: AuthStore;
};

async function setup(): Promise<UnknownUserErrorSetup> {
  vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
  const authStore: AuthStore = useAuthStore();
  authStore.$reset();
  vi.mocked(authStore.logout).mockReset();
  vi.mocked(authStore.setLoggingOut).mockImplementation((isLoggingOut: boolean): void => {
    authStore.isLoggingOut = isLoggingOut;
  });
  await router.replace({ name: 'login-error' });

  document.body.innerHTML = `
    <div>
      <div id="app"></div>
    </div>
  `;

  const wrapper: VueWrapper = mount(VApp, {
    attachTo: document.getElementById('app') || '',
    global: {
      plugins: [router],
    },
    slots: {
      default: h(RouterView),
    },
  });
  await flushPromises();

  return { wrapper, authStore };
}

enableAutoUnmount(afterEach);

describe('UnknownUserErrorView', () => {
  let testContext: UnknownUserErrorSetup;

  beforeEach(async (): Promise<void> => {
    testContext = await setup();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('it renders the error card', () => {
    const { wrapper }: UnknownUserErrorSetup = testContext;
    const alertTitle: DOMWrapper<Element> | undefined = wrapper.find('[data-testid$="alert-title"]');

    expect(alertTitle?.isVisible()).toBe(true);
    expect(alertTitle?.text()).toEqual('Unbekannter Benutzer');
  });

  test('it renders the error description', () => {
    const { wrapper }: UnknownUserErrorSetup = testContext;
    const alertTitle: DOMWrapper<Element> | undefined = wrapper.find('[data-testid$="alert-text"]');

    expect(alertTitle?.isVisible()).toBe(true);
    expect(alertTitle?.text()).toEqual('Der Benutzer ist im Schulportal SH nicht bekannt');
  });

  test('it renders the logout button', async () => {
    const { wrapper, authStore }: UnknownUserErrorSetup = testContext;
    const logoutButton: DOMWrapper<Element> | undefined = wrapper.find('[data-testid$="alert-button"]');

    expect(logoutButton?.isVisible()).toBe(true);
    expect(logoutButton?.text()).toEqual('Abmelden');

    await logoutButton?.trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('logout');
    await vi.waitFor(() => {
      expect(authStore.logout).toHaveBeenCalledOnce();
    });
  });
});

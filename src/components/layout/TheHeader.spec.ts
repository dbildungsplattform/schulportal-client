import { expect, test } from 'vitest';
import { DOMWrapper, VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { VApp } from 'vuetify/components';
import { h, type Component } from 'vue';
import router from '@/router';
import TheHeader from './TheHeader.vue';

let wrapper: VueWrapper | null = null;
import { RouterView, type RouteRecordRaw } from 'vue-router';
import routes from '@/router/routes';
import { StepUpLevel, useAuthStore, type AuthStore } from '@/stores/AuthStore';
import { useMasterDataStore } from '@/stores/MasterDataStore';
import axiosApiInstance from '@/services/ApiService';
import MockAdapter from 'axios-mock-adapter';
import { AxiosError, AxiosHeaders } from 'axios';
import { useOrganisationStore, type OrganisationStore } from '@/stores/OrganisationStore';
import { DoFactory } from 'test/DoFactory';

let authStore: AuthStore;
let mockAdapter: MockAdapter;
let unauthorizedError: AxiosError;

beforeEach(async () => {
  vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
  authStore = useAuthStore();
  authStore.$reset();
  vi.mocked(authStore.logout).mockReset();
  vi.mocked(useMasterDataStore().isInitialized).mockReturnValue(true);
  mockAdapter = new MockAdapter(axiosApiInstance);
  unauthorizedError = new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 401,
    statusText: 'Unauthorized',
    data: null,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
  document.body.innerHTML = `
    <div>
      <div id="app"></div>
    </div>
  `;

  await router.replace('/');

  wrapper = mount(VApp, {
    attachTo: document.getElementById('app') || '',
    global: {
      components: {
        TheHeader: TheHeader as Component,
      },
      plugins: [router],
    },
    slots: {
      default: [h(TheHeader), h(RouterView)],
    },
  });
  await flushPromises();
});

afterEach(() => {
  vi.unstubAllGlobals();
  wrapper?.unmount();
  mockAdapter.restore();
  vi.restoreAllMocks();
});

describe('TheHeader', () => {
  async function openDirtySchoolForm(): Promise<void> {
    const organisationStore: OrganisationStore = useOrganisationStore();
    organisationStore.$reset();
    organisationStore.currentSchule = DoFactory.getSchule();
    organisationStore.rootChildren = [DoFactory.getSchule()];
    authStore.isAuthenticated = true;
    authStore.acr = StepUpLevel.GOLD;
    authStore.hasSchulverwaltungPermission = true;
    await router.push({ name: 'schule-edit', params: { id: organisationStore.currentSchule.id } });
    await flushPromises();
    await wrapper!.get('[data-testid="schulname-input"] input').setValue('Neue Testschule');
    await flushPromises();
  }

  test('it renders the header', () => {
    expect(wrapper?.find('[data-testid="header"]').isVisible()).toBe(true);
  });

  test('should suppress pending 401 responses before the logout view has loaded', async () => {
    authStore.isAuthenticated = true;
    await flushPromises();
    const logoutRoute: RouteRecordRaw = routes.find((route: RouteRecordRaw): boolean => route.name === 'logout')!;
    let showView: ((component: Component) => void) | undefined;
    const view: Promise<Component> = new Promise((resolve: (component: Component) => void): void => {
      showView = resolve;
    });
    const loadView: () => Promise<Component> = vi.fn((): Promise<Component> => view);
    router.addRoute({ name: 'logout', path: logoutRoute.path, component: loadView });
    let respond: () => void = () => {
      throw new Error('Pending responses have not been initialized');
    };
    const response: Promise<never> = new Promise(
      (_resolve: (value: never) => void, reject: (reason: AxiosError) => void) => {
        respond = (): void => reject(unauthorizedError);
      },
    );
    mockAdapter.onGet('/api/personen').replyOnce(() => response);
    mockAdapter.onGet('/api/organisationen').replyOnce(() => response);
    const requests: Promise<PromiseSettledResult<unknown>[]> = Promise.allSettled([
      axiosApiInstance.get('/api/personen'),
      axiosApiInstance.get('/api/organisationen'),
    ]);
    await flushPromises();

    try {
      await wrapper!.get('[data-testid="nav-logout-button"]').trigger('click');
      await vi.waitFor((): void => expect(loadView).toHaveBeenCalledOnce());
      expect(authStore.logout).not.toHaveBeenCalled();
      expect(authStore.isLoggingOut).toBe(true);
      const originalUrl: string = window.location.href;
      vi.stubGlobal('window', { location: { href: originalUrl } });
      respond();

      const results: PromiseSettledResult<unknown>[] = await requests;
      for (const result of results) {
        expect(result).toMatchObject({ status: 'rejected', reason: { response: { status: 401 } } });
      }
      expect(window.location.href).toBe(originalUrl);
    } finally {
      vi.unstubAllGlobals();
      respond();
      showView?.({ template: '<div />' });
      await flushPromises();
      router.addRoute(logoutRoute);
    }
    expect(router.currentRoute.value.name).toBe('logout');
  });

  test('should keep login redirects enabled when logout is cancelled in a dirty form', async () => {
    await openDirtySchoolForm();

    await wrapper!.get('[data-testid="nav-logout-button"]').trigger('click');
    await flushPromises();

    expect(authStore.logout).not.toHaveBeenCalled();
    expect(authStore.isLoggingOut).toBe(false);
    await new DOMWrapper(document.body).get('[data-testid="close-unsaved-changes-dialog-button"]').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('schule-edit');
    expect(authStore.isLoggingOut).toBe(false);

    const originalUrl: string = window.location.href;
    vi.stubGlobal('window', { location: { href: originalUrl } });
    mockAdapter.onGet('/api/personen').replyOnce(() => Promise.reject(unauthorizedError));

    await expect(axiosApiInstance.get('/api/personen')).rejects.toMatchObject({ response: { status: 401 } });

    expect(window.location.href).toBe(`/api/auth/login?redirectUrl=${originalUrl}`);
  });

  test('should start logout only after confirming unsaved changes and removing the unload handler', async () => {
    await openDirtySchoolForm();

    const beforeUnload: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(beforeUnload);
    expect(beforeUnload.defaultPrevented).toBe(true);

    await wrapper!.get('[data-testid="nav-logout-button"]').trigger('click');
    await flushPromises();
    expect(authStore.logout).not.toHaveBeenCalled();

    vi.mocked(authStore.logout).mockImplementation((): Promise<void> => {
      const event: Event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      return Promise.resolve();
    });
    await new DOMWrapper(document.body).get('[data-testid="confirm-unsaved-changes-button"]').trigger('click');
    await vi.waitFor((): void => expect(authStore.logout).toHaveBeenCalledOnce());
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('logout');
    expect(authStore.logout).toHaveBeenCalledOnce();
    expect(authStore.isLoggingOut).toBe(true);
  });

  test('should still redirect unauthorized requests to login when not logging out', async () => {
    const originalUrl: string = window.location.href;
    vi.stubGlobal('window', { location: { href: originalUrl } });
    mockAdapter.onGet('/api/personen').replyOnce(() => Promise.reject(unauthorizedError));

    await expect(axiosApiInstance.get('/api/personen')).rejects.toMatchObject({ response: { status: 401 } });

    expect(window.location.href).toBe(`/api/auth/login?redirectUrl=${originalUrl}`);
  });

  test.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'should not mark the current page as logging out for a %s click',
    async (modifier: string) => {
      authStore.isAuthenticated = true;
      await flushPromises();
      const logoutButton: Omit<DOMWrapper<Element>, 'exists'> = wrapper!.get('[data-testid="nav-logout-button"]');

      await logoutButton.trigger('click', { [modifier]: true });

      expect(authStore.isLoggingOut).toBe(false);
      expect(authStore.logout).not.toHaveBeenCalled();
    },
  );
});

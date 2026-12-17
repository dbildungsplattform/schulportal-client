import { expect, onTestFinished, test, type Mock } from 'vitest';
import { DOMWrapper, VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { VApp } from 'vuetify/components';
import { h, type Component } from 'vue';
import router from '@/router';
import TheHeader from './TheHeader.vue';
import { RouterView, type RouteRecordRaw } from 'vue-router';
import routes from '@/router/routes';
import { StepUpLevel, useAuthStore, type AuthStore } from '@/stores/AuthStore';
import { useMasterDataStore } from '@/stores/MasterDataStore';
import axiosApiInstance, { setLoggingOut } from '@/services/ApiService';
import MockAdapter from 'axios-mock-adapter';
import { AxiosError, AxiosHeaders } from 'axios';
import { useOrganisationStore, type OrganisationStore } from '@/stores/OrganisationStore';
import { DoFactory } from 'test/DoFactory';

let wrapper: VueWrapper | null = null;
let authStore: AuthStore;
let mockAdapter: MockAdapter;

beforeEach(async () => {
  // Register shared cleanup first so test-specific cleanup runs before it.
  onTestFinished(() => {
    vi.unstubAllGlobals();
    wrapper?.unmount();
    mockAdapter.restore();
    vi.restoreAllMocks();
  });
  setLoggingOut(false);

  vi.spyOn(window, 'scrollTo').mockImplementation((): void => undefined);
  authStore = useAuthStore();
  authStore.$reset();
  vi.mocked(authStore.logout).mockReset();
  vi.mocked(authStore.setLoggingOut).mockImplementation((loggingOut: boolean): void => {
    authStore.isLoggingOut = loggingOut;
    setLoggingOut(loggingOut);
  });
  authStore.setLoggingOut(false);
  vi.mocked(useMasterDataStore().isInitialized).mockReturnValue(true);
  mockAdapter = new MockAdapter(axiosApiInstance);

  const app: HTMLDivElement = document.createElement('div');
  app.id = 'app';
  document.body.replaceChildren(app);

  await router.replace('/');

  wrapper = mount(VApp, {
    attachTo: app,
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

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise: Promise<T> = new Promise<T>((resolvePromise: (value: T | PromiseLike<T>) => void): void => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

function respondUnauthorized(): Promise<never> {
  // The interceptor checks instanceof AxiosError; use the same constructor as ApiService.
  const error: AxiosError = new AxiosError('Unauthorized', 'ERR_BAD_REQUEST', undefined, undefined, {
    status: 401,
    statusText: 'Unauthorized',
    data: null,
    headers: {},
    config: { headers: new AxiosHeaders() },
  });

  return Promise.reject(error);
}

type PendingLogoutView = {
  waitUntilLoading: () => Promise<void>;
  finishLoading: () => Promise<void>;
  restoreRoute: () => void;
};

function holdLogoutView(): PendingLogoutView {
  const logoutRoute: RouteRecordRaw | undefined = routes.find(
    (route: RouteRecordRaw): boolean => route.name === 'logout',
  );
  if (!logoutRoute) {
    throw new Error('Logout route not found');
  }

  const logoutView: Deferred<Component> = createDeferred<Component>();
  const loadLogoutView: Mock<() => Promise<Component>> = vi.fn((): Promise<Component> => logoutView.promise);
  router.addRoute({ name: 'logout', path: logoutRoute.path, component: loadLogoutView });

  return {
    waitUntilLoading: (): Promise<void> => vi.waitFor((): void => expect(loadLogoutView).toHaveBeenCalledOnce()),
    finishLoading: async (): Promise<void> => {
      logoutView.resolve({ template: '<div />' });
      await flushPromises();
    },
    restoreRoute: (): void => {
      router.addRoute(logoutRoute);
    },
  };
}

describe('TheHeader', () => {
  type LoginRedirect = { originalUrl: string; location: { href: string } };

  function clickLogout(options?: MouseEventInit): Promise<void> {
    return wrapper!.get('[data-testid="nav-logout-button"]').trigger('click', options);
  }

  function trackLoginRedirect(): LoginRedirect {
    const href: string = window.location.href;
    const redirect: LoginRedirect = { originalUrl: href, location: { href } };
    vi.stubGlobal('window', { location: redirect.location });

    return redirect;
  }

  function isUnloadBlocked(): boolean {
    const event: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);

    return event.defaultPrevented;
  }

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

  test('should link to the logout view and log out once without a second confirmation', async () => {
    authStore.isAuthenticated = true;
    await flushPromises();

    const logoutHref: string = router.resolve({ name: 'logout' }).href;
    expect(wrapper!.get('a[data-testid="nav-logout-button"]').attributes('href')).toBe(logoutHref);
    await clickLogout();
    await vi.waitFor((): void => expect(authStore.logout).toHaveBeenCalledOnce());
    expect(router.currentRoute.value.name).toBe('logout');
    expect(wrapper!.find('[data-testid="confirm-logout-button"]').exists()).toBe(false);
  });

  test('should not redirect to login on a 401 while the logout view is loading', async () => {
    authStore.isAuthenticated = true;
    await flushPromises();

    const logoutView: PendingLogoutView = holdLogoutView();

    const releaseResponses: Deferred<void> = createDeferred<void>();
    const respondWhenReleased: Mock<() => Promise<never>> = vi.fn(async (): Promise<never> => {
      await releaseResponses.promise;
      return respondUnauthorized();
    });

    mockAdapter.onGet('/api/personen').replyOnce(respondWhenReleased);
    mockAdapter.onGet('/api/organisationen').replyOnce(respondWhenReleased);
    const requests: Promise<PromiseSettledResult<unknown>[]> = Promise.allSettled([
      axiosApiInstance.get('/api/personen'),
      axiosApiInstance.get('/api/organisationen'),
    ]);

    onTestFinished(async () => {
      releaseResponses.resolve();
      await requests;
      vi.unstubAllGlobals();
      await logoutView.finishLoading();
      logoutView.restoreRoute();
    });

    await vi.waitFor((): void => expect(respondWhenReleased).toHaveBeenCalledTimes(2));
    await clickLogout();
    await logoutView.waitUntilLoading();
    expect(authStore.logout).not.toHaveBeenCalled();
    expect(authStore.isLoggingOut).toBe(true);

    const redirect: LoginRedirect = trackLoginRedirect();
    releaseResponses.resolve();

    for (const result of await requests) {
      expect(result).toMatchObject({ status: 'rejected', reason: { response: { status: 401 } } });
    }
    expect(redirect.location.href).toBe(redirect.originalUrl);

    vi.unstubAllGlobals();
    await logoutView.finishLoading();
    expect(router.currentRoute.value.name).toBe('logout');
  });

  test('should redirect to login on a 401 after cancelling logout from a dirty form', async () => {
    await openDirtySchoolForm();

    await clickLogout();
    await flushPromises();

    expect(authStore.logout).not.toHaveBeenCalled();
    expect(authStore.isLoggingOut).toBe(false);
    await new DOMWrapper(document.body).get('[data-testid="close-unsaved-changes-dialog-button"]').trigger('click');
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('schule-edit');
    expect(authStore.isLoggingOut).toBe(false);

    const redirect: LoginRedirect = trackLoginRedirect();
    mockAdapter.onGet('/api/personen').replyOnce(respondUnauthorized);
    await expect(axiosApiInstance.get('/api/personen')).rejects.toMatchObject({ response: { status: 401 } });

    expect(redirect.location.href).toBe(`/api/auth/login?redirectUrl=${redirect.originalUrl}`);
  });

  test('should wait for confirmation and clear the unload warning before logging out', async () => {
    await openDirtySchoolForm();
    expect(isUnloadBlocked()).toBe(true);

    await clickLogout();
    await flushPromises();
    expect(authStore.logout).not.toHaveBeenCalled();

    let unloadBlockedAtLogout: boolean | undefined;
    vi.mocked(authStore.logout).mockImplementation((): Promise<void> => {
      unloadBlockedAtLogout = isUnloadBlocked();
      return Promise.resolve();
    });
    await new DOMWrapper(document.body).get('[data-testid="confirm-unsaved-changes-button"]').trigger('click');
    await vi.waitFor((): void => expect(authStore.logout).toHaveBeenCalledOnce());
    await flushPromises();

    expect(unloadBlockedAtLogout).toBe(false);
    expect(router.currentRoute.value.name).toBe('logout');
    expect(authStore.isLoggingOut).toBe(true);
  });

  test('should still redirect unauthorized requests to login when not logging out', async () => {
    const redirect: LoginRedirect = trackLoginRedirect();
    mockAdapter.onGet('/api/personen').replyOnce(respondUnauthorized);

    await expect(axiosApiInstance.get('/api/personen')).rejects.toMatchObject({ response: { status: 401 } });

    expect(redirect.location.href).toBe(`/api/auth/login?redirectUrl=${redirect.originalUrl}`);
  });

  test.each(['ctrlKey', 'metaKey', 'shiftKey', 'altKey'])(
    'should not mark the current page as logging out for a %s click',
    async (modifier: string) => {
      authStore.isAuthenticated = true;
      await flushPromises();

      // Stop native navigation in jsdom after RouterLink has handled the click.
      document.body.addEventListener('click', (event: Event): void => event.preventDefault(), { once: true });
      await clickLogout({ [modifier]: true });
      await flushPromises();

      expect(router.currentRoute.value.name).not.toBe('logout');
      expect(authStore.isLoggingOut).toBe(false);
      expect(authStore.logout).not.toHaveBeenCalled();
    },
  );
});

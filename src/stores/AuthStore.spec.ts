import {
  AuthApiAxiosParamCreator,
  RollenSystemRechtEnum as RollenSystemRecht,
  type UserinfoResponse,
} from '@/api-client/generated';
import type { RequestArgs } from '@/api-client/generated/base';
import MockAdapter from 'axios-mock-adapter';
import { createPinia, setActivePinia } from 'pinia';
import { vi, MockInstance } from 'vitest';
import { DoFactory } from 'test/DoFactory';
import { useAuthStore, type AuthStore } from './AuthStore';
import axiosApiInstance, { setCsrfToken } from '@/services/ApiService';

vi.mock('@/services/ApiService', async () => ({
  ...(await vi.importActual<typeof import('@/services/ApiService')>('@/services/ApiService')),
  setCsrfToken: vi.fn(),
}));

describe('AuthStore', () => {
  function setup(): { authStore: AuthStore; mockAdapter: MockAdapter } {
    setActivePinia(createPinia());
    const authStore: AuthStore = useAuthStore();
    authStore.$reset();
    authStore.setLoggingOut(false);
    const mockAdapter: MockAdapter = new MockAdapter(axiosApiInstance);
    mockAdapter.reset();
    vi.restoreAllMocks();
    return { authStore, mockAdapter };
  }

  it('should initialize state correctly', () => {
    const { authStore }: { authStore: AuthStore } = setup();
    expect(authStore.isAuthenticated).toBe(false);
    expect(authStore.currentUser).toBeNull();
    expect(authStore.currentUserPermissions).toEqual([]);
    expect(authStore.hasImportPermission).toBe(false);
    expect(authStore.hasKlassenverwaltungPermission).toBe(false);
    expect(authStore.hasPersonenAnlegenPermission).toBe(false);
    expect(authStore.hasPersonenLoeschenPermission).toBe(false);
    expect(authStore.hasPersonenSyncPermission).toBe(false);
    expect(authStore.hasPersonenverwaltungPermission).toBe(false);
    expect(authStore.hasRollenverwaltungPermission).toBe(false);
    expect(authStore.hasSchulverwaltungPermission).toBe(false);
    expect(authStore.hasSchultraegerverwaltungPermission).toBe(false);
    expect(authStore.hasBehoerdenverwaltungPermission).toBe(false);
    expect(authStore.hasPersonenBulkPermission).toBe(false);
    expect(authStore.hasPortalVerwaltungPermission).toBe(false);
    expect(authStore.hasHinweiseBearbeitenPermission).toBe(false);
    expect(authStore.hasLandesbediensteteSuchenUndHinzufügenPermission).toBe(false);
    expect(authStore.hasEingeschränktNeueBenutzerErstellenPermission).toBe(false);
    expect(authStore.hasAngeboteVerwaltenPermission).toBe(false);
    expect(authStore.hasRollenerweiternPermission).toBe(false);
    expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    expect(authStore.hasEingeschränktAngeboteVerwaltenPermission).toBe(false);
    expect(authStore.hasVidisPermission).toBe(false);
    expect(authStore.acr).toBe('none');
    expect(authStore.timeLimitInfos).toEqual([]);
  });

  describe('logout', () => {
    const logoutTokenUrl: string = '/api/auth/logout/csrf-token';

    afterEach(() => {
      vi.restoreAllMocks();
      document.querySelectorAll('form[action="/api/auth/logout"]').forEach((form: Element) => form.remove());
    });

    it.each([
      {
        name: 'the new session token instead of the cached token',

        status: 200,
        expectedToken: 'current-token',
      },
      { name: 'a recovered token', status: 200, expectedToken: 'recovered-csrf-token' },
      { name: 'no token after explicit authorization', status: 204, expectedToken: null },
    ])(
      'should submit a POST logout form with $name',
      async ({ status, expectedToken }: { status: number; expectedToken: string | null }): Promise<void> => {
        const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
        mockAdapter.onGet(logoutTokenUrl).replyOnce(status, expectedToken ? { csrfToken: expectedToken } : undefined);
        const logoutRequest: RequestArgs = await AuthApiAxiosParamCreator().authenticationControllerLogout();
        const submit: MockInstance = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(function (
          this: HTMLFormElement,
        ): void {
          expect(authStore.isLoggingOut).toBe(true);
          expect(this.method).toBe('post');
          expect(this.method.toUpperCase()).toBe(logoutRequest.options.method);
          expect(this.getAttribute('action')).toBe(logoutRequest.url);
          expect(this.isConnected).toBe(true);
          expect(new FormData(this).get('csrfToken')).toBe(expectedToken);
        });

        await authStore.logout();

        expect(submit).toHaveBeenCalledOnce();
        expect(document.querySelector(`form[action="${logoutRequest.url}"]`)).toBeNull();
      },
    );

    it.each([401, 500, 200])(
      'should not submit logout when token retrieval returns %s without a token',
      async (status: number): Promise<void> => {
        const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
        mockAdapter.onGet(logoutTokenUrl).replyOnce(status, {});
        const submit: MockInstance = vi
          .spyOn(HTMLFormElement.prototype, 'submit')
          .mockImplementation((): void => undefined);

        await authStore.logout();

        expect(submit).not.toHaveBeenCalled();
        expect(authStore.isLoggingOut).toBe(false);
        expect(authStore.logoutErrorCode).not.toBe('');
      },
    );

    it('should not submit logout after leaving the view while the token request is pending', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const request: AbortController = new AbortController();
      mockAdapter.onGet(logoutTokenUrl).replyOnce(() => {
        request.abort();
        return [200, { csrfToken: 'recovered-csrf-token' }];
      });
      const submit: MockInstance = vi
        .spyOn(HTMLFormElement.prototype, 'submit')
        .mockImplementation((): void => undefined);

      await authStore.logout(request.signal);

      expect(submit).not.toHaveBeenCalled();
      expect(authStore.logoutErrorCode).toBe('');
    });
  });

  describe('initializeAuthStatus', () => {
    it('should get login status', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.currentUser).toBeNull();
      expect(authStore.hasKlassenverwaltungPermission).toBe(false);
      expect(authStore.hasPersonenverwaltungPermission).toBe(false);
      expect(authStore.hasRollenverwaltungPermission).toBe(false);
      expect(authStore.hasSchulverwaltungPermission).toBe(false);
      expect(authStore.hasSchultraegerverwaltungPermission).toBe(false);
      expect(authStore.hasBehoerdenverwaltungPermission).toBe(false);
      expect(authStore.hasPersonenSyncPermission).toBe(false);
      expect(authStore.hasImportPermission).toBe(false);

      await authStore.initializeAuthStatus();

      expect(authStore.isAuthenticated).toBe(true);
      expect(authStore.currentUser).toEqual(mockInfo);
      expect(authStore.hasKlassenverwaltungPermission).toBe(false);
      expect(authStore.hasPersonenverwaltungPermission).toBe(false);
      expect(authStore.hasRollenverwaltungPermission).toBe(true);
      expect(authStore.hasSchulverwaltungPermission).toBe(true);
      expect(authStore.hasSchultraegerverwaltungPermission).toBe(false);
      expect(authStore.hasBehoerdenverwaltungPermission).toBe(false);
      expect(authStore.hasPersonenSyncPermission).toBe(true);
      expect(authStore.hasImportPermission).toBe(true);
      expect(setCsrfToken).toHaveBeenCalledWith('mock-csrf-token');
    });

    it('should replace permissions when authentication is initialized again', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const initialInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      initialInfo.personenkontexte[0]!.rolle.systemrechte = [
        RollenSystemRecht.RollenErweitern,
        RollenSystemRecht.MptRollenZuordnen,
      ];
      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, initialInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();
      expect(authStore.hasRollenerweiternPermission).toBe(true);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([RollenSystemRecht.MptRollenZuordnen]);

      const updatedInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      updatedInfo.personenkontexte[0]!.rolle.systemrechte = [RollenSystemRecht.KlassenVerwalten];
      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, updatedInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.currentUserPermissions).toEqual([RollenSystemRecht.KlassenVerwalten]);
      expect(authStore.hasKlassenverwaltungPermission).toBe(true);
      expect(authStore.hasRollenerweiternPermission).toBe(false);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });

    it('should include the MPT right in granted gated rights when present', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = ['MPT_ROLLEN_ZUORDNEN'];

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).toContain('MPT_ROLLEN_ZUORDNEN');
    });

    it('should not include the MPT right in granted gated rights when absent', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).not.toContain('MPT_ROLLEN_ZUORDNEN');
    });

    it('should collect all granted gated Rollen systemrechte (MPT and Pilot)', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = [
        'MPT_ROLLEN_ZUORDNEN',
        'PILOT_2_ROLLEN_ZUORDNEN',
        'PILOT_5_ROLLEN_ZUORDNEN',
      ];

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).toEqual([
        'MPT_ROLLEN_ZUORDNEN',
        'PILOT_2_ROLLEN_ZUORDNEN',
        'PILOT_5_ROLLEN_ZUORDNEN',
      ]);
    });

    it('should set behoerdenverwaltung permission when present', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = ['BEHOERDEN_VERWALTEN'];

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.hasBehoerdenverwaltungPermission).toBe(true);
    });

    it('should save no system permissions if none are present', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      const mockResponse: UserinfoResponse = DoFactory.getUserinfoResponse({ personenkontexte: [] });

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockResponse);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.currentUserPermissions).toEqual([]);

      await authStore.initializeAuthStatus();

      expect(authStore.isAuthenticated).toBe(true);
      expect(authStore.currentUserPermissions).toEqual([]);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });

    it('should not authenticate on server error', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      authStore.hasRollenerweiternPermission = true;
      authStore.setLoggingOut(true);
      mockAdapter.onGet('/api/auth/logininfo').replyOnce(401, 'unauthorized error');

      expect(authStore.isAuthenticated).toBe(false);

      await authStore.initializeAuthStatus();

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.hasRollenerweiternPermission).toBe(false);
      expect(authStore.isLoggingOut).toBe(true);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });
  });

  describe('getCsrfToken', () => {
    it('should call setCsrfToken on success', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.getCsrfToken();

      expect(setCsrfToken).toHaveBeenCalledWith('mock-csrf-token');
    });

    it('should not call setCsrfToken on failure', async () => {
      const { authStore, mockAdapter }: { authStore: AuthStore; mockAdapter: MockAdapter } = setup();
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(500);

      await authStore.getCsrfToken();

      expect(setCsrfToken).not.toHaveBeenCalled();
    });
  });
});

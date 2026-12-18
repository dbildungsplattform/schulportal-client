import {
  AuthApiAxiosParamCreator,
  RollenSystemRechtEnum as RollenSystemRecht,
  type UserinfoResponse,
} from '@/api-client/generated';
import type { RequestArgs } from '@/api-client/generated/base';
import MockAdapter from 'axios-mock-adapter';
import { createPinia, setActivePinia } from 'pinia';
import { DoFactory } from 'test/DoFactory';
import { useAuthStore, type AuthStore } from './AuthStore';
import axiosApiInstance from '@/services/ApiService';
import type { MockInstance } from 'vitest';

describe('AuthStore', () => {
  let authStore: AuthStore;
  let mockadapter: MockAdapter;

  beforeEach(() => {
    setActivePinia(createPinia());
    authStore = useAuthStore();
    authStore.$reset();
    mockadapter = new MockAdapter(axiosApiInstance);
  });

  it('should initalize state correctly', () => {
    expect(authStore.isAuthenticated).toBe(false);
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
        cachedToken: 'old-token',
        status: 200,
        expectedToken: 'current-token',
      },
      { name: 'a recovered token', cachedToken: null, status: 200, expectedToken: 'recovered-csrf-token' },
      { name: 'no token after explicit authorization', cachedToken: 'old-token', status: 204, expectedToken: null },
    ])(
      'should submit a POST logout form with $name',
      async ({
        cachedToken,
        status,
        expectedToken,
      }: {
        cachedToken: string | null;
        status: number;
        expectedToken: string | null;
      }): Promise<void> => {
        authStore.csrfToken = cachedToken;
        mockadapter.onGet(logoutTokenUrl).replyOnce(status, expectedToken ? { csrfToken: expectedToken } : undefined);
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
        expect(authStore.csrfToken).toBe(expectedToken);
        expect(document.querySelector(`form[action="${logoutRequest.url}"]`)).toBeNull();
      },
    );

    it.each([401, 500, 200])(
      'should not submit logout when token retrieval returns %s without a token',
      async (status: number): Promise<void> => {
        mockadapter.onGet(logoutTokenUrl).replyOnce(status, {});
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
      const request: AbortController = new AbortController();
      mockadapter.onGet(logoutTokenUrl).replyOnce(() => {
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
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();

      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      const initializeAuthStatus: Promise<void> = authStore.initializeAuthStatus();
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
      await initializeAuthStatus;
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
      expect(authStore.csrfToken).toBe('mock-csrf-token');
    });

    it('should replace permissions when authentication is initialized again', async () => {
      const initialInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      initialInfo.personenkontexte[0]!.rolle.systemrechte = [
        RollenSystemRecht.RollenErweitern,
        RollenSystemRecht.MptRollenZuordnen,
      ];
      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, initialInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();
      expect(authStore.hasRollenerweiternPermission).toBe(true);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([RollenSystemRecht.MptRollenZuordnen]);

      const updatedInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      updatedInfo.personenkontexte[0]!.rolle.systemrechte = [RollenSystemRecht.KlassenVerwalten];
      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, updatedInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.currentUserPermissions).toEqual([RollenSystemRecht.KlassenVerwalten]);
      expect(authStore.hasKlassenverwaltungPermission).toBe(true);
      expect(authStore.hasRollenerweiternPermission).toBe(false);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });

    it('should include the MPT right in granted gated rights when present', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = ['MPT_ROLLEN_ZUORDNEN'];

      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).toContain('MPT_ROLLEN_ZUORDNEN');
    });

    it('should not include the MPT right in granted gated rights when absent', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();

      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).not.toContain('MPT_ROLLEN_ZUORDNEN');
    });

    it('should collect all granted gated Rollen systemrechte (MPT and Pilot)', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = [
        'MPT_ROLLEN_ZUORDNEN',
        'PILOT_2_ROLLEN_ZUORDNEN',
        'PILOT_5_ROLLEN_ZUORDNEN',
      ];

      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).toEqual([
        'MPT_ROLLEN_ZUORDNEN',
        'PILOT_2_ROLLEN_ZUORDNEN',
        'PILOT_5_ROLLEN_ZUORDNEN',
      ]);
    });

    it('should set behoerdenverwaltung permission when present', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = ['BEHOERDEN_VERWALTEN'];

      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.hasBehoerdenverwaltungPermission).toBe(true);
    });

    it('should save no system permissions if none are present', async () => {
      const mockResponse: UserinfoResponse = DoFactory.getUserinfoResponse({ personenkontexte: [] });

      mockadapter.onGet('/api/auth/logininfo').replyOnce(200, mockResponse);
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      const initializeAuthStatus: Promise<void> = authStore.initializeAuthStatus();
      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.currentUserPermissions).toEqual([]);
      await initializeAuthStatus;
      expect(authStore.isAuthenticated).toBe(true);
      expect(authStore.currentUserPermissions).toEqual([]);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });

    it('should not authenticate on server error', async () => {
      authStore.hasRollenerweiternPermission = true;
      authStore.isLoggingOut = true;
      mockadapter.onGet('/api/auth/logininfo').replyOnce(401, 'unauthorized error');

      const initializeAuthStatus: Promise<void> = authStore.initializeAuthStatus();
      expect(authStore.isAuthenticated).toBe(false);
      await initializeAuthStatus;
      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.hasRollenerweiternPermission).toBe(false);
      expect(authStore.isLoggingOut).toBe(true);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });
  });

  describe('getCsrfToken', () => {
    it('should store the csrf token on success', async () => {
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.getCsrfToken();

      expect(authStore.csrfToken).toBe('mock-csrf-token');
    });

    it('should set csrfToken to null on failure', async () => {
      mockadapter.onGet('/api/auth/csrf-token').replyOnce(500);

      await authStore.getCsrfToken();

      expect(authStore.csrfToken).toBeNull();
    });
  });
});

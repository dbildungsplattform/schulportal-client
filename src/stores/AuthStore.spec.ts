import type { UserinfoResponse } from '@/api-client/generated';
import MockAdapter from 'axios-mock-adapter';
import { createPinia, setActivePinia } from 'pinia';
import { vi } from 'vitest';
import { DoFactory } from 'test/DoFactory';
import { useAuthStore, type AuthStore } from './AuthStore';
import axiosApiInstance, { setCsrfToken } from '@/services/ApiService';

vi.mock('@/services/ApiService', async () => ({
  ...(await vi.importActual<typeof import('@/services/ApiService')>('@/services/ApiService')),
  setCsrfToken: vi.fn(),
}));

describe('AuthStore', () => {
  let authStore: AuthStore;
  let mockAdapter: MockAdapter;

  beforeEach(() => {
    setActivePinia(createPinia());
    authStore = useAuthStore();
    authStore.$reset();
    mockAdapter = new MockAdapter(axiosApiInstance);
    mockAdapter.reset();
    vi.restoreAllMocks();
  });

  it('should initialize state correctly', () => {
    expect(authStore.isAuthenticated).toBe(false);
    expect(authStore.currentUser).toBe(null);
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

  describe('initializeAuthStatus', () => {
    it('should get login status', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.currentUser).toBe(null);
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

    it('should include the MPT right in granted gated rights when present', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = ['MPT_ROLLEN_ZUORDNEN'];

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.grantedGatedRollenSystemrechte).toContain('MPT_ROLLEN_ZUORDNEN');
    });

    it('should not include the MPT right in granted gated rights when absent', async () => {
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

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
      const mockInfo: UserinfoResponse = DoFactory.getUserinfoResponse();
      mockInfo.personenkontexte[0]!.rolle.systemrechte = ['BEHOERDEN_VERWALTEN'];

      mockAdapter.onGet('/api/auth/logininfo').replyOnce(200, mockInfo);
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.initializeAuthStatus();

      expect(authStore.hasBehoerdenverwaltungPermission).toBe(true);
    });

    it('should save no system permissions if none are present', async () => {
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
      mockAdapter.onGet('/api/auth/logininfo').replyOnce(401, 'unauthorized error');

      expect(authStore.isAuthenticated).toBe(false);

      await authStore.initializeAuthStatus();

      expect(authStore.isAuthenticated).toBe(false);
      expect(authStore.grantedGatedRollenSystemrechte).toEqual([]);
    });
  });

  describe('getCsrfToken', () => {
    it('should call setCsrfToken on success', async () => {
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(200, { csrfToken: 'mock-csrf-token' });

      await authStore.getCsrfToken();

      expect(setCsrfToken).toHaveBeenCalledWith('mock-csrf-token');
    });

    it('should not call setCsrfToken on failure', async () => {
      mockAdapter.onGet('/api/auth/csrf-token').replyOnce(500);

      await authStore.getCsrfToken();

      expect(setCsrfToken).not.toHaveBeenCalled();
    });
  });
});

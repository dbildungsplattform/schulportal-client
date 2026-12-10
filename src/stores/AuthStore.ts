import axiosApiInstance from '@/services/ApiService';
import type { AxiosResponse } from 'axios';
import { getResponseErrorCode } from '@/utils/errorHandlers';
import { defineStore, type Store, type StoreDefinition } from 'pinia';
import {
  AuthApiFactory,
  RollenSystemRechtEnum as RollenSystemRecht,
  type AuthApiInterface,
  type CsrfTokenResponse,
  type PersonTimeLimitInfoResponse,
  type UserinfoResponse,
} from '../api-client/generated/api';
import type { Organisation } from './OrganisationStore';
import { GATED_ROLLEN_SYSTEMRECHTE } from './types/GatedRollen';

export enum StepUpLevel {
  NONE = 'none',
  SILVER = 'silver',
  GOLD = 'gold',
}

export type UserInfo = {
  sub: string;
  name: string | null;
  given_name: string | null;
  family_name: string | null;
  middle_name: string | null;
  preferred_username: string | null;
  profile: string | null;
  picture: string | null;
  website: string | null;
  email: string | null;
  email_verified: boolean | null;
  zoneinfo: string | null;
  locale: string | null;
  phone_number: string | null;
  updated_at: string | null;
  personId: string | null;
  personenkontexte: Array<PersonenkontextRolleFields> | null;
  password_updated_at: string | null;
};

export type PersonenkontextRolleFields = {
  organisation: Organisation;
  rolle: {
    systemrechte: Array<string>;
    serviceProviderIds: Array<string>;
  };
};

type AuthState = {
  currentUser: UserInfo | null;
  currentUserPermissions: Array<string>;
  hasImportPermission: boolean;
  hasKlassenverwaltungPermission: boolean;
  hasPersonenAnlegenPermission: boolean;
  hasPersonenLoeschenPermission: boolean;
  hasPersonenSyncPermission: boolean;
  hasPersonenverwaltungPermission: boolean;
  hasRollenverwaltungPermission: boolean;
  hasSchulverwaltungPermission: boolean;
  hasSchultraegerverwaltungPermission: boolean;
  hasBehoerdenverwaltungPermission: boolean;
  hasPersonenBulkPermission: boolean;
  hasPortalVerwaltungPermission: boolean;
  hasHinweiseBearbeitenPermission: boolean;
  hasLandesbediensteteSuchenUndHinzufügenPermission: boolean;
  hasEingeschränktNeueBenutzerErstellenPermission: boolean;
  hasAngeboteVerwaltenPermission: boolean;
  hasRollenerweiternPermission: boolean;
  /** The gated RollenSystemRechte (MPT_ROLLEN_ZUORDNEN, PILOT_1_ROLLEN_ZUORDNEN, ...) the current user actually holds. */
  grantedGatedRollenSystemrechte: RollenSystemRecht[];
  hasEingeschränktAngeboteVerwaltenPermission: boolean;
  hasVidisPermission: boolean;
  isAuthenticated: boolean;
  isLoggingOut: boolean;
  logoutErrorCode: string;
  acr: StepUpLevel;
  timeLimitInfos: PersonTimeLimitInfoResponse[];
  csrfToken: string | null;
};

type AuthActions = {
  logout: (signal?: AbortSignal) => Promise<void>;
  initializeAuthStatus: () => Promise<void>;
  getCsrfToken: () => Promise<void>;
};

type AuthGetters = object;

export type AuthStore = Store<'authStore', AuthState, AuthGetters, AuthActions>;

const authApi: AuthApiInterface = AuthApiFactory(undefined, '', axiosApiInstance);

async function requestLogoutCsrfToken(signal?: AbortSignal): Promise<string | null> {
  const response: AxiosResponse<CsrfTokenResponse> = await authApi.authenticationControllerGetCsrfToken({
    signal,
    validateStatus: (status: number): boolean => status === 200 || status === 401,
  });
  if (response.status === 401) {
    // The backend still decides whether this session can log out without a token.
    return null;
  }

  const csrfToken: string | undefined = response.data?.csrfToken;
  if (typeof csrfToken !== 'string' || !csrfToken.trim()) {
    throw new Error('Logout CSRF token was missing from the response');
  }

  return csrfToken;
}

function submitLogoutForm(csrfToken: string | null): void {
  const form: HTMLFormElement = document.createElement('form');
  form.method = 'post';
  form.action = '/api/auth/logout';
  if (csrfToken) {
    const csrfInput: HTMLInputElement = document.createElement('input');
    csrfInput.type = 'hidden';
    csrfInput.name = 'csrfToken';
    csrfInput.value = csrfToken;
    form.appendChild(csrfInput);
  }
  document.body.appendChild(form);

  try {
    form.submit();
  } finally {
    form.remove();
  }
}

export const useAuthStore: StoreDefinition<'authStore', AuthState, AuthGetters, AuthActions> = defineStore(
  'authStore',
  {
    state: (): AuthState => ({
      currentUser: null,
      currentUserPermissions: [],
      hasImportPermission: false,
      hasKlassenverwaltungPermission: false,
      hasPersonenAnlegenPermission: false,
      hasPersonenLoeschenPermission: false,
      hasPersonenSyncPermission: false,
      hasPersonenverwaltungPermission: false,
      hasRollenverwaltungPermission: false,
      hasSchulverwaltungPermission: false,
      hasSchultraegerverwaltungPermission: false,
      hasBehoerdenverwaltungPermission: false,
      hasPersonenBulkPermission: false,
      hasPortalVerwaltungPermission: false,
      hasHinweiseBearbeitenPermission: false,
      hasLandesbediensteteSuchenUndHinzufügenPermission: false,
      hasEingeschränktNeueBenutzerErstellenPermission: false,
      hasAngeboteVerwaltenPermission: false,
      hasRollenerweiternPermission: false,
      grantedGatedRollenSystemrechte: [],
      hasEingeschränktAngeboteVerwaltenPermission: false,
      isAuthenticated: false,
      isLoggingOut: false,
      logoutErrorCode: '',
      acr: StepUpLevel.NONE,
      timeLimitInfos: [],
      csrfToken: null,
      hasVidisPermission: false,
    }),
    actions: {
      async logout(signal?: AbortSignal): Promise<void> {
        this.isLoggingOut = true;
        this.logoutErrorCode = '';
        try {
          let csrfToken: string | null = this.csrfToken;
          if (!csrfToken) {
            csrfToken = await requestLogoutCsrfToken(signal);
            if (csrfToken !== null) {
              this.csrfToken = csrfToken;
            }
          }
          signal?.throwIfAborted();
          submitLogoutForm(csrfToken);
        } catch (error: unknown) {
          if (!signal?.aborted) {
            this.logoutErrorCode = getResponseErrorCode(error, 'LOGOUT_FAILED');
            this.isLoggingOut = false;
          }
        }
      },

      async initializeAuthStatus() {
        try {
          const { data, status: loginStatus }: { data: UserinfoResponse; status: number } =
            await authApi.authenticationControllerInfo({
              validateStatus: null,
            });

          if (loginStatus >= 200 && loginStatus < 400) {
            this.isAuthenticated = true;
            this.currentUser = data;
            this.acr = data.acr as StepUpLevel;
            this.timeLimitInfos = data.timeLimits;
            await this.getCsrfToken();

            /* extract all system permissions from current user's personenkontexte */
            this.currentUserPermissions = [];
            const personenkontexte: Array<PersonenkontextRolleFields> | null = this.currentUser.personenkontexte;
            personenkontexte?.forEach((personenkontext: PersonenkontextRolleFields) => {
              personenkontext.rolle.systemrechte.forEach((systemrecht: string) => {
                /* push unique permissions only */
                if (systemrecht && this.currentUserPermissions.indexOf(systemrecht) === -1) {
                  this.currentUserPermissions.push(systemrecht);
                }
              });
            });

            /* set permission aliases for easier global access */
            this.hasImportPermission = this.currentUserPermissions.includes(RollenSystemRecht.ImportDurchfuehren);
            this.hasKlassenverwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.KlassenVerwalten,
            );
            this.hasPersonenAnlegenPermission = this.currentUserPermissions.includes(RollenSystemRecht.PersonenAnlegen);
            this.hasPersonenLoeschenPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.PersonenSofortLoeschen,
            );
            this.hasPersonenSyncPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.PersonSynchronisieren,
            );
            this.hasPersonenverwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.PersonenVerwalten,
            );
            this.hasRollenverwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.RollenVerwalten,
            );
            this.hasSchulverwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.SchulenVerwalten,
            );
            this.hasSchultraegerverwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.SchultraegerVerwalten,
            );
            this.hasBehoerdenverwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.BehoerdenVerwalten,
            );
            this.hasPersonenBulkPermission = this.currentUserPermissions.includes(RollenSystemRecht.BulkVerwalten);
            this.hasPortalVerwaltungPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.SchulportalVerwalten,
            );
            this.hasHinweiseBearbeitenPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.HinweiseBearbeiten,
            );
            this.hasLandesbediensteteSuchenUndHinzufügenPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.LandesbediensteteSuchenUndHinzufuegen,
            );
            this.hasEingeschränktNeueBenutzerErstellenPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.EingeschraenktNeueBenutzerErstellen,
            );
            this.hasAngeboteVerwaltenPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.AngeboteVerwalten,
            );
            this.hasRollenerweiternPermission = this.currentUserPermissions.includes(RollenSystemRecht.RollenErweitern);
            this.grantedGatedRollenSystemrechte = GATED_ROLLEN_SYSTEMRECHTE.filter((systemrecht: RollenSystemRecht) =>
              this.currentUserPermissions.includes(systemrecht),
            );
            this.hasEingeschränktAngeboteVerwaltenPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.AngeboteEingeschraenktVerwalten,
            );
            this.hasVidisPermission = this.currentUserPermissions.includes(
              RollenSystemRecht.SchulischeVidisAngeboteAbrufen,
            );
          } else {
            throw new Error('User info could not be retrieved.');
          }
        } catch {
          // If user info can't be retrieved, consider the user unauthenticated.
          this.currentUser = null;
          this.currentUserPermissions = [];
          this.hasImportPermission = false;
          this.hasKlassenverwaltungPermission = false;
          this.hasPersonenAnlegenPermission = false;
          this.hasPersonenLoeschenPermission = false;
          this.hasPersonenSyncPermission = false;
          this.hasPersonenverwaltungPermission = false;
          this.hasRollenverwaltungPermission = false;
          this.hasSchulverwaltungPermission = false;
          this.hasSchultraegerverwaltungPermission = false;
          this.hasBehoerdenverwaltungPermission = false;
          this.hasPersonenBulkPermission = false;
          this.hasPortalVerwaltungPermission = false;
          this.hasHinweiseBearbeitenPermission = false;
          this.hasLandesbediensteteSuchenUndHinzufügenPermission = false;
          this.hasEingeschränktNeueBenutzerErstellenPermission = false;
          this.hasAngeboteVerwaltenPermission = false;
          this.hasRollenerweiternPermission = false;
          this.grantedGatedRollenSystemrechte = [];
          this.hasEingeschränktAngeboteVerwaltenPermission = false;
          this.hasVidisPermission = false;
          this.isAuthenticated = false;
          this.acr = StepUpLevel.NONE;
          this.timeLimitInfos = [];
          this.csrfToken = null;
        }
      },

      async getCsrfToken(): Promise<void> {
        try {
          const response: AxiosResponse<CsrfTokenResponse> = await authApi.authenticationControllerGetCsrfToken();
          this.csrfToken = response.data.csrfToken;
        } catch {
          this.csrfToken = null;
        }
      },
    },
  },
);

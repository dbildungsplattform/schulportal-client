import axiosApiInstance from '@/services/ApiService';
import { getResponseErrorCode } from '@/utils/errorHandlers';
import type { SortOrder } from '@/utils/sorting';
import { type AxiosResponse } from 'axios';
import { defineStore, type Store, type StoreDefinition } from 'pinia';
import {
  OrganisationenApiFactory,
  type OrganisationenApiInterface,
  type OrganisationsbeziehungWithOrganisationenResponse,
  type SortFieldOrganisationsbeziehung,
} from '../api-client/generated/api';

const organisationApi: OrganisationenApiInterface = OrganisationenApiFactory(undefined, '', axiosApiInstance);
const relationshipListRequestTokens: WeakMap<object, symbol> = new WeakMap<object, symbol>();

export type OrganisationsbeziehungenParams = {
  offset?: number;
  limit?: number;
  searchString?: string;
  sortOrder?: SortOrder;
  sortField?: SortFieldOrganisationsbeziehung;
};

type OrganisationsbeziehungState = {
  beziehungen: Array<OrganisationsbeziehungWithOrganisationenResponse>;
  total: number;
  errorCode: string;
  loading: boolean;
};

type PagedOrganisationsbeziehungenResponse = {
  items: Array<OrganisationsbeziehungWithOrganisationenResponse>;
  total: number;
};

type OrganisationsbeziehungGetters = object;

type OrganisationsbeziehungActions = {
  loadBeziehungen: (organisationId: string, params?: OrganisationsbeziehungenParams) => Promise<void>;
  deleteBeziehung: (beziehungId: string) => Promise<string | undefined>;
};

export type OrganisationsbeziehungStore = Store<
  'organisationsbeziehungStore',
  OrganisationsbeziehungState,
  OrganisationsbeziehungGetters,
  OrganisationsbeziehungActions
>;

export const useOrganisationsbeziehungStore: StoreDefinition<
  'organisationsbeziehungStore',
  OrganisationsbeziehungState,
  OrganisationsbeziehungGetters,
  OrganisationsbeziehungActions
> = defineStore('organisationsbeziehungStore', {
  state: (): OrganisationsbeziehungState => ({
    beziehungen: [],
    total: 0,
    errorCode: '',
    loading: false,
  }),

  actions: {
    async deleteBeziehung(beziehungId: string): Promise<string | undefined> {
      try {
        await organisationApi.organisationControllerDeleteOrganisationsbeziehung(beziehungId);
        return undefined;
      } catch (error: unknown) {
        return getResponseErrorCode(error, 'DELETE_RELATIONSHIP_ERROR');
      }
    },

    async loadBeziehungen(organisationId: string, params?: OrganisationsbeziehungenParams): Promise<void> {
      const requestToken: symbol = Symbol();
      relationshipListRequestTokens.set(this, requestToken);
      const isLatestRequest: () => boolean = (): boolean => relationshipListRequestTokens.get(this) === requestToken;
      this.loading = true;
      this.errorCode = '';
      try {
        const response: AxiosResponse<
          Array<OrganisationsbeziehungWithOrganisationenResponse> | PagedOrganisationsbeziehungenResponse
        > = await organisationApi.organisationControllerGetOrganisationsbeziehungen(
          organisationId,
          params?.offset,
          params?.limit,
          params?.searchString || undefined,
          params?.sortOrder,
          params?.sortField,
        );
        if (!isLatestRequest()) {
          return;
        }
        if (Array.isArray(response.data)) {
          this.beziehungen = response.data;
          this.total = +response.headers['x-paging-total'];
        } else {
          this.beziehungen = response.data.items;
          this.total = response.data.total;
        }
      } catch (error: unknown) {
        if (isLatestRequest()) {
          this.errorCode = getResponseErrorCode(error, 'UNSPECIFIED_ERROR');
        }
      } finally {
        if (isLatestRequest()) {
          this.loading = false;
        }
      }
    },
  },
});

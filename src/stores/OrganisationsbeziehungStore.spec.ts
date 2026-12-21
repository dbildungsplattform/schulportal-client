import {
  SortFieldOrganisationsbeziehung,
  type OrganisationsbeziehungWithOrganisationenResponse,
} from '@/api-client/generated';
import axiosApiInstance from '@/services/ApiService';
import { SortOrder } from '@/utils/sorting';
import { flushPromises } from '@vue/test-utils';
import MockAdapter from 'axios-mock-adapter';
import { createPinia, setActivePinia } from 'pinia';
import { DoFactory } from 'test/DoFactory';
import { useOrganisationsbeziehungStore, type OrganisationsbeziehungStore } from './OrganisationsbeziehungStore';

const mockadapter: MockAdapter = new MockAdapter(axiosApiInstance);

describe('OrganisationsbeziehungStore', () => {
  let store: OrganisationsbeziehungStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useOrganisationsbeziehungStore();
    store.$reset();
    mockadapter.reset();
    vi.restoreAllMocks();
  });

  describe('when deleting an existing relationship', () => {
    function setup(): string {
      const url: string = '/api/organisationen/beziehungen/relation-1';
      mockadapter.onDelete(url).replyOnce(204);
      return url;
    }

    it('sends a DELETE by relationship ID and reports success', async () => {
      const url: string = setup();
      await expect(store.deleteBeziehung('relation-1')).resolves.toBeUndefined();
      expect(mockadapter.history.delete).toHaveLength(1);
      expect(mockadapter.history.delete[0]?.url).toBe(url);
    });
  });

  describe('when the server denies deletion', () => {
    function setup(): void {
      mockadapter
        .onDelete('/api/organisationen/beziehungen/relation-1')
        .replyOnce(404, { i18nKey: 'MISSING_PERMISSIONS' });
    }

    it('returns the error code without replacing the list error', async () => {
      setup();
      await expect(store.deleteBeziehung('relation-1')).resolves.toBe('MISSING_PERMISSIONS');
      expect(store.errorCode).toBe('');
    });
  });

  describe('loadBeziehungen', () => {
    type ListResponse = [number, { items: OrganisationsbeziehungWithOrganisationenResponse[]; total: number }];

    function createDeferredResponse(): { promise: Promise<ListResponse>; resolve: (value: ListResponse) => void } {
      let resolvePromise: ((value: ListResponse) => void) | undefined;
      const promise: Promise<ListResponse> = new Promise<ListResponse>(
        (resolve: (value: ListResponse | PromiseLike<ListResponse>) => void): void => {
          resolvePromise = resolve;
        },
      );
      const resolve: (value: ListResponse) => void = (value: ListResponse): void => {
        if (!resolvePromise) {
          throw new Error('The deferred response has not been initialized.');
        }
        resolvePromise(value);
      };
      return { promise, resolve };
    }

    it('should ignore an older error while loading and an older result after loading', async (): Promise<void> => {
      const olderBeziehung: OrganisationsbeziehungWithOrganisationenResponse = DoFactory.getOrganisationsbeziehung();
      const latestBeziehung: OrganisationsbeziehungWithOrganisationenResponse = DoFactory.getOrganisationsbeziehung();
      const olderResponse: ReturnType<typeof createDeferredResponse> = createDeferredResponse();
      const latestResponse: ReturnType<typeof createDeferredResponse> = createDeferredResponse();
      mockadapter
        .onGet(/\/api\/organisationen\/org-1\/beziehungen\?.*searchString=older/)
        .replyOnce(() => olderResponse.promise);
      mockadapter.onGet(/\/api\/organisationen\/org-1\/beziehungen\?.*searchString=failed/).replyOnce(500);
      mockadapter
        .onGet(/\/api\/organisationen\/org-1\/beziehungen\?.*searchString=latest/)
        .replyOnce(() => latestResponse.promise);

      const olderRequest: Promise<void> = store.loadBeziehungen('org-1', { searchString: 'older' });
      const failedRequest: Promise<void> = store.loadBeziehungen('org-1', { searchString: 'failed' });
      const latestRequest: Promise<void> = store.loadBeziehungen('org-1', { searchString: 'latest' });
      await flushPromises();
      await failedRequest;
      expect(store.errorCode).toBe('');
      expect(store.loading).toBe(true);

      latestResponse.resolve([200, { items: [latestBeziehung], total: 1 }]);
      await latestRequest;
      expect(store.beziehungen).toEqual([latestBeziehung]);
      expect(store.total).toBe(1);
      expect(store.loading).toBe(false);

      olderResponse.resolve([200, { items: [olderBeziehung], total: 14 }]);
      await olderRequest;
      expect(store.beziehungen).toEqual([latestBeziehung]);
      expect(store.total).toBe(1);
      expect(store.errorCode).toBe('');
      expect(store.loading).toBe(false);
    });

    it('should load beziehungen and total from the paging header', async () => {
      const beziehungen: Array<OrganisationsbeziehungWithOrganisationenResponse> = [
        DoFactory.getOrganisationsbeziehung(),
        DoFactory.getOrganisationsbeziehung(),
      ];
      mockadapter
        .onGet(/\/api\/organisationen\/org-1\/beziehungen.*/)
        .replyOnce(200, beziehungen, { 'x-paging-total': '12' });

      const promise: Promise<void> = store.loadBeziehungen('org-1');
      expect(store.loading).toBe(true);
      await promise;

      expect(store.loading).toBe(false);
      expect(store.beziehungen).toEqual(beziehungen);
      expect(store.total).toBe(12);
      expect(store.errorCode).toBe('');
    });

    it('should load beziehungen and total from the paged response body', async () => {
      const beziehungen: Array<OrganisationsbeziehungWithOrganisationenResponse> = [
        DoFactory.getOrganisationsbeziehung(),
        DoFactory.getOrganisationsbeziehung(),
      ];
      mockadapter
        .onGet(/\/api\/organisationen\/org-1\/beziehungen.*/)
        .replyOnce(200, { items: beziehungen, total: 27, offset: 0, limit: 30 });

      await store.loadBeziehungen('org-1');

      expect(store.loading).toBe(false);
      expect(store.beziehungen).toEqual(beziehungen);
      expect(store.total).toBe(27);
      expect(store.errorCode).toBe('');
    });

    it('should send pagination, search and sorting params', async () => {
      mockadapter.onGet(/\/api\/organisationen\/org-1\/beziehungen.*/).replyOnce(200, [], { 'x-paging-total': '0' });

      await store.loadBeziehungen('org-1', {
        offset: 30,
        limit: 30,
        searchString: 'abc',
        sortField: SortFieldOrganisationsbeziehung.AndereOrganisationName,
        sortOrder: SortOrder.Desc,
      });

      const requestUrl: string = mockadapter.history['get'][0]!.url!;
      expect(requestUrl).toContain('offset=30');
      expect(requestUrl).toContain('limit=30');
      expect(requestUrl).toContain('searchString=abc');
      expect(requestUrl).toContain('sortField=andereOrganisationName');
      expect(requestUrl).toContain('sortOrder=desc');
    });

    it('should not send an empty search string', async () => {
      mockadapter.onGet(/\/api\/organisationen\/org-1\/beziehungen.*/).replyOnce(200, [], { 'x-paging-total': '0' });

      await store.loadBeziehungen('org-1', { searchString: '' });

      expect(mockadapter.history['get'][0]!.url).not.toContain('searchString');
    });

    it('should handle error code', async () => {
      mockadapter
        .onGet(/\/api\/organisationen\/org-1\/beziehungen.*/)
        .replyOnce(500, { i18nKey: 'some mock server error' });

      await store.loadBeziehungen('org-1');

      expect(store.loading).toBe(false);
      expect(store.errorCode).toBe('some mock server error');
    });

    it('should handle string error', async () => {
      mockadapter.onGet(/\/api\/organisationen\/org-1\/beziehungen.*/).replyOnce(500, 'some mock server error');

      await store.loadBeziehungen('org-1');

      expect(store.errorCode).toBe('UNSPECIFIED_ERROR');
    });
  });
});

import { DOMWrapper, enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createMemoryHistory, createRouter, RouterView, type Router } from 'vue-router';
import { DoFactory } from 'test/DoFactory';
import routes from '@/router/routes';
import {
  OrganisationsTyp,
  useOrganisationStore,
  type Organisation,
  type OrganisationStore,
} from '@/stores/OrganisationStore';

enableAutoUnmount(afterEach);

async function setup(): Promise<{
  body: DOMWrapper<HTMLElement>;
  store: OrganisationStore;
  behoerde: Organisation;
  router: Router;
}> {
  document.body.innerHTML = '<div id="app"></div>';
  const parent: Organisation = DoFactory.getOrganisation({ typ: OrganisationsTyp.Land });
  const behoerde: Organisation = DoFactory.getOrganisation({
    typ: OrganisationsTyp.Behoerde,
    name: 'Schulamt Nord',
    administriertVon: parent.id,
  });
  const store: OrganisationStore = useOrganisationStore();
  store.$reset();
  store.rootChildren = [DoFactory.getOrganisation({ typ: OrganisationsTyp.Land }), parent];
  vi.spyOn(store, 'getOrganisationById').mockImplementation((): Promise<void> => {
    store.currentOrganisation = behoerde;
    return Promise.resolve();
  });
  vi.spyOn(store, 'getParentOrganisationsByIds').mockImplementation((): Promise<void> => {
    store.parentOrganisationen = [parent];
    return Promise.resolve();
  });
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes,
  });
  await router.push({ name: 'behoerde-details', params: { id: behoerde.id } });
  const wrapper: VueWrapper = mount(RouterView, {
    attachTo: '#app',
    global: { plugins: [router], stubs: { OrganisationsbeziehungenSection: true } },
  });
  await flushPromises();
  await wrapper.get('[data-testid="behoerde-edit-button"]').trigger('click');
  await vi.dynamicImportSettled();
  await flushPromises();
  return { body: new DOMWrapper(document.body), store, behoerde, router };
}

describe('Behoerde edit view', () => {
  it('edits only the name and shows the saved response in the overview', async () => {
    const { body, store, behoerde }: Awaited<ReturnType<typeof setup>> = await setup();
    const input: DOMWrapper<HTMLInputElement> = body.find('[data-testid="behoerdenname-input"] input');
    expect(input.element.value).toBe(behoerde.name);
    const radios: DOMWrapper<HTMLInputElement>[] = body.findAll(
      '[data-testid="zustaendigkeitsbereich-radio-group"] input',
    );
    expect(radios).toHaveLength(2);
    expect(radios[1]!.element.checked).toBe(true);
    expect(radios.every((radio: DOMWrapper<HTMLInputElement>) => radio.element.disabled)).toBe(true);
    radios[0]!.element.click();
    expect(radios[1]!.element.checked).toBe(true);
    vi.spyOn(store, 'updateOrganisationNameById').mockImplementation((): Promise<void> => {
      store.updatedOrganisation = { ...behoerde, name: 'Schulamt Süd', version: 2 };
      return Promise.resolve();
    });
    await input.setValue('Schulamt Süd');
    await body.get('[data-testid="behoerde-form"]').trigger('submit');
    await vi.waitFor(() =>
      expect(body.get('[data-testid="behoerde-success-text"]').text()).toContain('erfolgreich geändert'),
    );
    expect(store.updateOrganisationNameById).toHaveBeenCalledWith(
      behoerde.id,
      'Schulamt Süd',
      OrganisationsTyp.Behoerde,
    );
    expect(body.get('[data-testid="created-behoerde-name"]').text()).toBe('Schulamt Süd');
  });

  it('keeps the original name and the draft when the server rejects an update', async () => {
    const { body, store, behoerde }: Awaited<ReturnType<typeof setup>> = await setup();
    vi.spyOn(store, 'updateOrganisationNameById').mockImplementation((): Promise<void> => {
      store.errorCode = 'BEHOERDE_NAME_EINDEUTIG';
      return Promise.resolve();
    });
    await body.get('[data-testid="behoerdenname-input"] input').setValue('Schulamt West');
    await body.get('[data-testid="behoerde-form"]').trigger('submit');
    await vi.waitFor(() => expect(body.text()).toContain('Der Behördenname existiert bereits.'));
    expect(store.currentOrganisation?.name).toBe(behoerde.name);
    await body.get('[data-testid="spsh-alert-button"]').trigger('click');
    expect(body.get<HTMLInputElement>('[data-testid="behoerdenname-input"] input').element.value).toBe('Schulamt West');
  });

  it('does not submit an invalid name and discards the draft only after confirmation', async () => {
    const { body, store, behoerde }: Awaited<ReturnType<typeof setup>> = await setup();
    await body.get('[data-testid="behoerdenname-input"] input').setValue(' Schulamt');
    await body.get('[data-testid="behoerde-form"]').trigger('submit');
    await vi.waitFor(() =>
      expect(body.text()).toContain('Der Behördenname darf nicht mit Leerzeichen beginnen oder enden.'),
    );
    expect(store.updateOrganisationNameById).not.toHaveBeenCalled();
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    await body.get('[data-testid="behoerde-form-discard-button"]').trigger('click');
    await flushPromises();
    await body.get('[data-testid="confirm-unsaved-changes-button"]').trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(body.find('[data-testid="behoerde-form"]').exists()).toBe(false);
    expect(body.get('[data-testid="behoerde-name"]').text()).toBe(behoerde.name);
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
  });

  it('keeps the draft when navigation is cancelled and leaves when discard is confirmed', async () => {
    const { body, router, store }: Awaited<ReturnType<typeof setup>> = await setup();
    await body.get('[data-testid="behoerdenname-input"] input').setValue('Schulamt West');
    await body.get('[data-testid="behoerde-form-discard-button"]').trigger('click');
    await flushPromises();
    await body.get('[data-testid="close-unsaved-changes-dialog-button"]').trigger('click');
    expect(body.get<HTMLInputElement>('[data-testid="behoerdenname-input"] input').element.value).toBe('Schulamt West');
    const leaving: ReturnType<Router['push']> = router.push({ name: 'behoerde-management' });
    await vi.dynamicImportSettled();
    await flushPromises();
    await body.get('[data-testid="confirm-unsaved-changes-button"]').trigger('click');
    await leaving;
    expect(router.currentRoute.value.name).toBe('behoerde-management');
    expect(store.updateOrganisationNameById).not.toHaveBeenCalled();
  });
});

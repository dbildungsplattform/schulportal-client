import routes from '@/router/routes';
import { DOMWrapper, VueWrapper, flushPromises, mount } from '@vue/test-utils';
import { expect, test } from 'vitest';
import { h } from 'vue';
import { createRouter, createWebHistory, RouterView, type Router } from 'vue-router';
import { VApp } from 'vuetify/components';
import { useAuthStore } from '@/stores/AuthStore';

let wrapper: VueWrapper | null = null;
let router: Router;

beforeEach(async () => {
  useAuthStore().$reset();
  vi.mocked(useAuthStore().logout).mockReset();
  router = createRouter({
    history: createWebHistory(),
    routes,
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    wrapper?.unmount();
  });

  router.push({ name: 'login-error' });
  await router.isReady();

  document.body.innerHTML = `
    <div>
      <div id="app"></div>
    </div>
  `;

  wrapper = mount(VApp, {
    attachTo: document.getElementById('app') || '',
    global: {
      plugins: [router],
    },
    slots: {
      default: h(RouterView),
    },
  });
});

describe('UnknownUserErrorView', () => {
  test('it renders the error card', () => {
    const alertTitle: DOMWrapper<Element> | undefined = wrapper?.find('[data-testid$="alert-title"]');

    expect(alertTitle?.isVisible()).toBe(true);
    expect(alertTitle?.text()).toEqual('Unbekannter Benutzer');
  });

  test('it renders the error description', () => {
    const alertTitle: DOMWrapper<Element> | undefined = wrapper?.find('[data-testid$="alert-text"]');

    expect(alertTitle?.isVisible()).toBe(true);
    expect(alertTitle?.text()).toEqual('Der Benutzer ist im Schulportal SH nicht bekannt');
  });

  test('it renders the logout button', async () => {
    const logoutButton: DOMWrapper<Element> | undefined = wrapper?.find('[data-testid$="alert-button"]');

    expect(logoutButton?.isVisible()).toBe(true);
    expect(logoutButton?.text()).toEqual('Abmelden');

    await logoutButton!.trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();

    expect(router.currentRoute.value.name).toBe('logout');
    expect(useAuthStore().logout).toHaveBeenCalledOnce();
  });
});

import { enableAutoUnmount, mount, type VueWrapper } from '@vue/test-utils';
import { ref, type Ref } from 'vue';
import {
  createMemoryHistory,
  createRouter,
  isNavigationFailure,
  NavigationFailureType,
  RouterView,
  type Router,
} from 'vue-router';
import { useBlockNavigationWhile } from './useBlockNavigationWhile';

enableAutoUnmount(afterEach);

type TestState = {
  active: Ref<boolean>;
  router: Router;
  wrapper: VueWrapper;
};

async function setup(initiallyActive: boolean): Promise<TestState> {
  document.body.innerHTML = '<div id="app"></div>';
  const active: Ref<boolean> = ref(initiallyActive);
  const router: Router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/details/:id',
        component: {
          setup(): () => null {
            useBlockNavigationWhile(active);
            return (): null => null;
          },
        },
      },
      { path: '/other', component: { render: (): null => null } },
    ],
  });
  await router.push('/details/1');
  const wrapper: VueWrapper = mount(RouterView, {
    attachTo: document.getElementById('app') || '',
    global: { plugins: [router] },
  });
  return { active, router, wrapper };
}

function isUnloadPrevented(): boolean {
  const event: Event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('useBlockNavigationWhile', (): void => {
  it.each(['/other', '/details/2'])(
    'blocks navigation to %s while active and allows it afterward',
    async (destination: string): Promise<void> => {
      const { active, router }: TestState = await setup(false);
      active.value = true;

      expect(isNavigationFailure(await router.push(destination), NavigationFailureType.aborted)).toBe(true);
      expect(router.currentRoute.value.path).toBe('/details/1');

      active.value = false;
      await router.push(destination);
      expect(router.currentRoute.value.path).toBe(destination);
    },
  );

  it('only prevents unloading while active, without waiting for the next tick', async (): Promise<void> => {
    const { active }: TestState = await setup(false);
    expect(isUnloadPrevented()).toBe(false);

    active.value = true;
    expect(isUnloadPrevented()).toBe(true);

    active.value = false;
    expect(isUnloadPrevented()).toBe(false);
  });

  it('prevents unloading when initially active and cleans up on unmount', async (): Promise<void> => {
    const { wrapper }: TestState = await setup(true);
    expect(isUnloadPrevented()).toBe(true);

    wrapper.unmount();
    expect(isUnloadPrevented()).toBe(false);
  });
});

import { onWatcherCleanup, watch, type Ref } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';

export function useBlockNavigationWhile(active: Readonly<Ref<boolean>>): void {
  onBeforeRouteLeave((): boolean => !active.value);
  onBeforeRouteUpdate((): boolean => !active.value);

  function preventUnload(event: BeforeUnloadEvent): void {
    event.preventDefault();
    event.returnValue = '';
  }

  watch(
    active,
    (blocking: boolean): void => {
      if (blocking) {
        window.addEventListener('beforeunload', preventUnload);
        onWatcherCleanup((): void => window.removeEventListener('beforeunload', preventUnload));
      }
    },
    { immediate: true, flush: 'sync' },
  );
}

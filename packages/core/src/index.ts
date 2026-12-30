import { computed, getCurrentInstance, getCurrentScope, onMounted, onScopeDispose, shallowRef, type ComputedRef } from 'vue';
import type { Cleanup, ReadableStore } from '@palmui/core';

/**
 * Read a framework-independent snapshot without proxying it or owning the store.
 * Component scopes subscribe after mounting; standalone effect scopes subscribe immediately.
 * The server renders the initial snapshot without attaching a long-lived listener.
 */
export function useStoreSnapshot<T>(store: ReadableStore<T>): ComputedRef<Readonly<T>> {
  if (!getCurrentScope()?.active) throw new Error('useStoreSnapshot requires an active Vue effect scope');
  // A wrapper also prevents Vue from treating a ref-shaped snapshot as our own ref.
  const box = shallowRef({ value: store.getSnapshot() });
  let disposed = false;
  let release: Cleanup | undefined;
  function sync() {
    if (disposed) return;
    const next = store.getSnapshot();
    // The store can stop this scope from inside getSnapshot().
    if (!disposed && !Object.is(box.value.value, next)) box.value = { value: next };
  }
  function connect() {
    if (disposed || release) return;
    const stop = store.subscribe(sync);
    if (disposed) { stop(); return; }
    release = stop;
    try {
      // Read again after subscription to close the read/subscribe gap.
      sync();
    } catch (error) {
      // Scope disposal has already run the cleanup, even if the read then throws.
      if (disposed) throw error;
      release = undefined;
      try { stop(); } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Palm UI store connection failed');
      }
      throw error;
    }
  }
  onScopeDispose(() => {
    disposed = true;
    const stop = release;
    release = undefined;
    stop?.();
  });
  if (getCurrentInstance()) onMounted(connect);
  else connect();
  return computed(() => box.value.value);
}
export { useFormReset, useRadioGroupChange } from './forms.js';
export type { FormResetGuard } from './forms.js';

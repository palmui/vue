import { toValue, watch, watchEffect, type MaybeRefOrGetter } from 'vue';
import { listenFormReset, resolveFormOwner, listenRadioGroupChange, type FormResetHandler } from '@palmui/core';

export interface FormResetGuard {
  /** Reactive model and editing state; changes supersede an earlier reset. */
  state: () => readonly unknown[];
  /** Reconcile the current DOM without resetting the model or draft. */
  restore: () => void;
}

export function useFormReset(
  control: MaybeRefOrGetter<HTMLElement | null>,
  reset: () => void,
  owner: MaybeRefOrGetter<string | undefined> = undefined,
  guard?: FormResetGuard,
) {
  let revision = 0;
  if (guard) watch(guard.state, () => { revision++; }, { flush: 'sync' });
  const handler: (() => void) | FormResetHandler = guard ? {
    capture() {
      const ticket = revision;
      return () => { if (ticket === revision) reset(); else guard.restore(); };
    },
  } : reset;
  watch(() => toValue(control), (element, _previous, onCleanup) => {
    if (!element) return;
    // Read the current owner for every event. Native input ownership can
    // change without replacing the input or its form element.
    onCleanup(listenFormReset(element, handler, () => {
      const id = toValue(owner);
      if (id === undefined) return resolveFormOwner(element);
      const root = element.getRootNode();
      const candidate = 'getElementById' in root ? (root as Document | ShadowRoot).getElementById(id) : null;
      return candidate?.tagName === 'FORM' ? candidate as HTMLFormElement : null;
    }));
  }, { flush: 'post', immediate: true });
}

export function useRadioGroupChange(control: MaybeRefOrGetter<HTMLInputElement | null>, reconcile: () => void) {
  watchEffect(onCleanup => {
    const element = toValue(control);
    if (element) onCleanup(listenRadioGroupChange(element, reconcile));
  }, { flush: 'post' });
}

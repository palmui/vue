import { toValue, watchEffect, type MaybeRefOrGetter } from 'vue';
import { listenFormReset, resolveFormOwner, listenRadioGroupChange } from '@palmui/core';

export function useFormReset(
  control: MaybeRefOrGetter<HTMLElement | null>,
  reset: () => void,
  owner: MaybeRefOrGetter<string | undefined> = undefined,
) {
  watchEffect(onCleanup => {
    const element = toValue(control);
    if (!element) return;
    // Read the current owner for every event. Native input ownership can
    // change without replacing the input or its form element.
    onCleanup(listenFormReset(element, reset, () => {
      if ('form' in element) return resolveFormOwner(element);
      const id = toValue(owner);
      if (id === undefined) return resolveFormOwner(element);
      const root = element.getRootNode();
      const candidate = 'getElementById' in root ? (root as Document | ShadowRoot).getElementById(id) : null;
      return candidate?.tagName === 'FORM' ? candidate as HTMLFormElement : null;
    }));
  }, { flush: 'post' });
}

export function useRadioGroupChange(control: MaybeRefOrGetter<HTMLInputElement | null>, reconcile: () => void) {
  watchEffect(onCleanup => {
    const element = toValue(control);
    if (element) onCleanup(listenRadioGroupChange(element, reconcile));
  }, { flush: 'post' });
}

import type { ObjectDirective } from 'vue';
import { mountTooltip, type TooltipBinding } from '@palmui/popover';
const bindings = new WeakMap<HTMLElement, ReturnType<typeof mountTooltip>>();
export const vTooltip: ObjectDirective<HTMLElement, TooltipBinding> = {
  mounted(element, binding) { bindings.set(element,mountTooltip(element,binding.value)); },
  updated(element,binding){bindings.get(element)?.update(binding.value);},
  beforeUnmount(element){bindings.get(element)?.dispose();bindings.delete(element);},
};

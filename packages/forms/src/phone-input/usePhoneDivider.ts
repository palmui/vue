import { computed, type MaybeRefOrGetter, type Ref } from 'vue'
import { useControlDivider } from '../useControlDivider.js'

export function usePhoneDivider(frame: Readonly<Ref<HTMLElement | null>>, enabled: MaybeRefOrGetter<boolean>) {
  const target = computed(() => frame.value?.querySelector<HTMLElement>('.palm-ui-phone-input__country') ?? null)
  return useControlDivider(target, enabled)
}

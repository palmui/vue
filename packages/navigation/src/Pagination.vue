<script setup lang="ts">
import { IconChevronLeft, IconChevronRight, IconDots } from '@tabler/icons-vue'
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, useTemplateRef, watch } from 'vue'
import { activeElementInTree, canRestoreFocus } from '@palmui/core'
import type { PaginationProps } from './pagination.types.js'
import { pageCount, clampPage as clampPageValue, paginationItems, pageKey, createPaginationDigits, observePaginationResponsiveFocus } from '@palmui/navigation'

const {
  total, modelValue, defaultPage = 1, variant = 'numbered', animated = true, disabled, hrefForPage, labels,
  showPrevious = true, showNext = true,
} = defineProps<PaginationProps>()
const emit = defineEmits<{ 'update:modelValue': [page: number] }>()
const nav = useTemplateRef<HTMLElement>('nav')
const localPage = shallowRef(defaultPage)
const digitHost = useTemplateRef<HTMLElement>('digits')

const count = computed(() => pageCount(total))
const hasArrows = computed(() => showPrevious || showNext)
const layout = computed(() => hasArrows.value ? variant : 'numbered')
function clampPage(value: number) { return clampPageValue(value, count.value) }
const page = computed(() => clampPage(modelValue ?? localPage.value))
watch(count, () => { if (modelValue === undefined && count.value > 0) localPage.value = page.value })

function usable(host: HTMLElement, element: Element | null): element is HTMLElement {
  const view = host.ownerDocument.defaultView
  return !!view && element instanceof view.HTMLElement && host.contains(element) &&
    element.isConnected && !element.matches(':disabled') && !element.closest('[hidden],[inert]') &&
    !!element.getClientRects().length && view.getComputedStyle(element).visibility === 'visible'
}

function focusCurrent(host: HTMLElement) {
  const current = host.querySelector<HTMLElement>('[aria-current="page"]')
  const fallback = [...host.querySelectorAll<HTMLElement>('button:not(:disabled),a[href]')].find(element => usable(host, element))
  const target = usable(host, current) ? current : fallback ?? host
  target.focus({ preventScroll: true })
}

// External prop changes can remove or disable a focused control without any
// selectPage call. Capture focus before the DOM patch, preserve a retained
// control, and recover only when the original interaction still owns focus.
watch([page, count, layout, () => disabled, () => showPrevious, () => showNext, () => hrefForPage],
  (_values, _previous, onCleanup) => {
    const host = nav.value
    const focused = host ? activeElementInTree(host) : null
    if (!host || !focused || !host.contains(focused)) return
    let cancelled = false
    onCleanup(() => { cancelled = true })
    void nextTick(() => {
      if (cancelled || nav.value !== host || !canRestoreFocus(host, focused)) return
      if (usable(host, focused)) {
        if (activeElementInTree(host) !== focused) focused.focus({ preventScroll: true })
      } else focusCurrent(host)
    })
  })

const items = computed(() => paginationItems(count.value, page.value))
const currentIndex = computed(() => items.value.indexOf(page.value))
const arrows = computed(() => [
  { name: 'previous', visible: showPrevious, icon: IconChevronLeft, label: labels?.previous ?? 'Назад', target: page.value - 1 },
  { name: 'next', visible: showNext, icon: IconChevronRight, label: labels?.next ?? 'Далее', target: page.value + 1 },
].map(arrow => ({
  ...arrow,
  unavailable: disabled || arrow.target < 1 || arrow.target > count.value,
})))
const pageText = computed(() => labels?.page ?? 'Страница')
const ofText = computed(() => labels?.of ?? 'из')
const status = computed(() => labels?.status?.(page.value, count.value) ?? `${pageText.value} ${page.value} ${ofText.value} ${count.value}`)
const initialDigits = String(page.value).split('')
let disposeDigits: (() => void) | undefined
let disposeResponsiveFocus: (() => void) | undefined
onMounted(() => {
  const navigation = nav.value
  if (navigation) disposeResponsiveFocus = observePaginationResponsiveFocus(navigation, () => focusCurrent(navigation))
  const host = digitHost.value
  if (!host) return
  const motion = createPaginationDigits(host)
  const stop = watch([page, () => animated], ([value, enabled]) => motion.update(value, enabled), { immediate: true, flush: 'post' })
  disposeDigits = () => { stop(); motion.destroy() }
})
onScopeDispose(() => { disposeResponsiveFocus?.(); disposeDigits?.() })

let requestRevision = 0
let pendingPage: number | undefined

async function selectPage(target: number, event: MouseEvent | KeyboardEvent) {
  if (disabled || (event.currentTarget as HTMLElement|null)?.matches(':disabled') || target === (pendingPage ?? page.value) || target < 1 || target > count.value) return
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const host = nav.value
  const focused = host ? activeElementInTree(host) : null
  // Controlled props are patched after synchronous update listeners return.
  // Compare nested requests with the latest proposal, not the stale prop.
  const ticket = ++requestRevision
  pendingPage = target
  try {
    if (modelValue === undefined) localPage.value = target
    emit('update:modelValue', target)
  } finally {
    void nextTick(() => { if (ticket === requestRevision) pendingPage = undefined })
  }
  if (hrefForPage) return

  await nextTick()
  const element = nav.value
  // A controlled update can transfer focus or retire the original host.
  // Only restore focus if this interaction still owns it after Vue's patch.
  if (ticket !== requestRevision || !element || element !== host || page.value !== target || !canRestoreFocus(element, focused ?? undefined)) return
  if (event instanceof KeyboardEvent || (focused && (!focused.isConnected || focused.matches(':disabled')))) {
    focusCurrent(element)
  }
}

function onKeydown(event: KeyboardEvent) {
  if (hrefForPage || disabled || !count.value || event.isComposing || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const target = pageKey(event.key, page.value, count.value, nav.value?.matches(':dir(rtl)'))
  if (target === undefined) return
  void selectPage(target, event)
  event.preventDefault()
}
</script>

<template>
  <nav ref="nav" class="palm-ui-pagination" :data-variant="layout" :data-arrows="hasArrows" :data-animated="animated"
    :aria-label="labels?.navigation ?? 'Страницы'" tabindex="-1" @keydown="onKeydown">
    <div class="palm-ui-pagination__layout">
      <template v-for="arrow in arrows" :key="arrow.name">
        <ol v-if="arrow.name === 'next' && layout === 'numbered' && items.length" class="palm-ui-pagination__pages"
          :style="{ '--palm-ui-pagination-index': currentIndex }">
          <li class="palm-ui-pagination__indicator" aria-hidden="true"></li>
          <li v-for="item in items" :key="item" class="palm-ui-pagination__item" :aria-hidden="typeof item !== 'number' || undefined">
            <component :is="!disabled && hrefForPage ? 'a' : 'button'" v-if="typeof item === 'number'"
              class="palm-ui-button palm-ui-button--ghost palm-ui-pagination__control palm-ui-pagination__page"
              :href="!disabled && hrefForPage ? hrefForPage(item) : undefined" :type="!disabled && hrefForPage ? undefined : 'button'"
              :disabled="disabled || undefined" :aria-current="page === item ? 'page' : undefined"
              :aria-label="labels?.pageLabel?.(item) ?? `${pageText} ${item}`" @click="selectPage(item, $event)">
              <span>{{ item }}</span>
            </component>
            <span v-else class="palm-ui-pagination__gap"><IconDots :size="16" /></span>
          </li>
        </ol>
        <component v-if="arrow.visible" :is="!arrow.unavailable && hrefForPage ? 'a' : 'button'"
          class="palm-ui-button palm-ui-button--ghost palm-ui-pagination__control palm-ui-pagination__arrow"
          :data-direction="arrow.name" :type="!arrow.unavailable && hrefForPage ? undefined : 'button'"
          :href="!arrow.unavailable && hrefForPage ? hrefForPage(arrow.target) : undefined"
          :disabled="arrow.unavailable || undefined" :aria-label="arrow.label" @click="selectPage(arrow.target, $event)">
          <component :is="arrow.icon" :size="16" aria-hidden="true" />
          <span>{{ arrow.label }}</span>
        </component>
      </template>
      <p class="palm-ui-pagination__counter" aria-hidden="true">
        <span>{{ pageText }}</span>
        <span ref="digits" class="palm-ui-pagination__digits" v-once>
          <span v-for="(digit, index) in initialDigits" :key="index" class="palm-ui-pagination__digit"><span data-pagination-digit>{{ digit }}</span></span>
        </span>
        <span>{{ ofText }}</span>
        <span>{{ count }}</span>
      </p>
      <span role="status" class="palm-ui-pagination__status">{{ status }}</span>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { computed, nextTick, shallowRef, useAttrs, useId, useTemplateRef, watch, type StyleValue } from 'vue'
import { activeElementInTree, canRestoreFocus, listenOutsideInteraction } from '@palmui/core'
import { IconLoader2, IconSearch, IconX } from '@tabler/icons-vue'
import Input from './Input.vue'
import { useSelectPopup } from '@palmui/vue-select'
import type { Appearance, FieldSize } from './types.js'

defineOptions({ inheritAttrs: false })
const {
  label = 'Поиск',
  placeholder = 'Поиск…',
  appearance = 'filled',
  size,
  clearable = true,
  clearLabel = 'Очистить поиск',
  dropdownLabel = 'Панель поиска',
  loading = false,
  loadingLabel = 'Поиск…',
  disabled = false,
  readonly = false,
} = defineProps<{
  label?: string | undefined
  placeholder?: string | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  clearable?: boolean | undefined
  clearLabel?: string | undefined
  dropdownLabel?: string | undefined
  loading?: boolean | undefined
  loadingLabel?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
}>()
const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ clear: []; search: [query: string] }>()
interface SearchPanelContext {
  query: string
  loading: boolean
  close: () => void
}
const slots = defineSlots<{
  leading?(): unknown
  clear?(): unknown
  filters?(props: SearchPanelContext): unknown
  dropdown?(props: SearchPanelContext): unknown
  footer?(props: SearchPanelContext): unknown
  shortcut?(): unknown
}>()

const attrs = useAttrs()
const root = useTemplateRef<HTMLElement>('root')
const control = useTemplateRef<InstanceType<typeof Input>>('control')
const popup = useTemplateRef<HTMLElement>('popup')
const clearAction = useTemplateRef<HTMLButtonElement>('clearAction')
const popupId = useId()
const open = shallowRef(false)
let restoringFocus = false
const expanded = computed(() => open.value && !disabled && !readonly)
const panelContext = computed<SearchPanelContext>(() => ({ query: model.value, loading, close: closePanel }))
const canClear = computed(() => clearable && !disabled && !readonly && model.value !== '')
const { style: popupStyle, update: updatePopup } = useSelectPopup(() => control.value?.input ?? null, expanded, popup, { onAnchorHidden: close })

function close() { open.value = false }
function restoreInput(input: HTMLInputElement) {
  restoringFocus = true
  try { input.focus({ preventScroll: true }) } finally { restoringFocus = false }
}
function closePanel() {
  const panel = popup.value, input = control.value?.input
  const previous = panel && activeElementInTree(panel)
  close()
  if (!input || !previous || !panel?.contains(previous)) return
  // The slot and its owner can both move focus while Vue retires the panel.
  void nextTick(() => {
    if (open.value || disabled || readonly || control.value?.input !== input || input.matches(':disabled')) return
    if (canRestoreFocus(input, previous)) restoreInput(input)
  })
}
function hasPanel() { return Boolean(slots.filters || slots.dropdown || slots.footer) }
function show() { if (!restoringFocus && !disabled && !readonly && hasPanel()) open.value = true }

// Capture ownership before Vue removes Clear; restore after the DOM patch only
// if the same live input still owns the empty query and nobody else took focus.
watch(canClear, (visible, wasVisible, onCleanup) => {
  const action = clearAction.value, input = control.value?.input
  if (visible || !wasVisible || model.value !== '' || disabled || readonly || !action?.matches(':focus') || !input) return
  let cancelled = false
  onCleanup(() => { cancelled = true })
  void nextTick(() => {
    if (cancelled || action.isConnected || !input.isConnected || control.value?.input !== input || canClear.value || model.value !== '' || disabled || readonly || input.matches(':disabled')) return
    const document = input.ownerDocument, active = document.activeElement
    if (active && active !== document.body && active !== document.documentElement) return
    restoreInput(input)
  })
})
watch(() => disabled || readonly, inactive => { if (inactive) close() })
watch(popup, (element, previous, onCleanup) => {
  if (!element && previous) close()
  const host = root.value
  if (!element || !host || !expanded.value || !element.isConnected) return
  const stop = listenOutsideInteraction([host], close)
  onCleanup(stop)
  if (typeof element.showPopover === 'function') element.showPopover()
  else element.removeAttribute('popover')
  updatePopup()
}, { flush: 'post' })

function inputAttrs() {
  const { class: _class, style: _style, type: _type, ...input } = attrs
  return input
}

function clear() {
  if (!canClear.value) return
  model.value = ''
  control.value?.focus({ preventScroll: true })
  emit('clear')
}

function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || disabled || readonly) return
  const fromInput = event.target === control.value?.input
  if (fromInput && event.key === 'Enter') emit('search', model.value)
  if (event.key !== 'Escape') return
  if (fromInput && canClear.value) {
    event.preventDefault()
    clear()
  } else if (expanded.value && popup.value?.contains(event.target as Node)) {
    event.preventDefault()
    control.value?.focus({ preventScroll: true })
  }
  close()
}

defineExpose({
  get input() { return control.value?.input ?? null },
  focus: (options?: FocusOptions) => control.value?.focus(options),
  select: () => control.value?.select(),
})
</script>

<template>
  <div ref="root" :class="['palm-ui-search-input', `palm-ui-field-appearance--${appearance}`, attrs.class]" :style="attrs.style as StyleValue" @keydown="onKeydown">
    <Input
      ref="control"
      v-model="model"
      :aria-label="label"
      :role="clearable ? undefined : 'searchbox'"
      :aria-busy="loading || undefined"
      autocomplete="off"
      enterkeyhint="search"
      v-bind="inputAttrs()"
      :aria-controls="expanded && hasPanel() ? popupId : attrs['aria-controls'] as string | undefined"
      :type="clearable ? 'search' : 'text'"
      :placeholder="placeholder"
      :size="size"
      :disabled="disabled"
      :readonly="readonly"
      @focus="show"
      @click="show"
      @input="show"
    >
      <template #leading>
        <IconLoader2 v-if="loading" :size="16" class="palm-ui-search-input__loader" aria-hidden="true" />
        <slot v-else name="leading"><IconSearch :size="16" aria-hidden="true" /></slot>
      </template>
      <template v-if="canClear || ($slots.shortcut && !model)" #trailing>
        <button v-if="canClear" ref="clearAction" type="button" class="palm-ui-input-action palm-ui-search-input__clear" :aria-label="clearLabel" @click="clear">
          <slot name="clear"><IconX :size="16" aria-hidden="true" /></slot>
        </button>
        <slot v-else name="shortcut" />
      </template>
    </Input>
    <span v-if="loading" class="palm-ui-search-input__status" role="status">{{ loadingLabel }}</span>
    <div v-if="expanded && hasPanel()" :id="popupId" ref="popup" popover="manual" role="region" :aria-label="dropdownLabel"
      :aria-busy="loading || undefined" class="palm-ui-search-input__dropdown" :style="popupStyle">
      <div v-if="$slots.filters" class="palm-ui-search-input__filters"><slot name="filters" v-bind="panelContext" /></div>
      <slot name="dropdown" v-bind="panelContext" />
      <div v-if="$slots.footer" class="palm-ui-search-input__footer"><slot name="footer" v-bind="panelContext" /></div>
    </div>
  </div>
</template>

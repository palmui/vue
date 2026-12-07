<script setup lang="ts">
import { IconCalendar, IconClock, IconX } from '@tabler/icons-vue'
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { Input } from '@palmui/vue-forms'
import { useAnchoredPopover } from '@palmui/vue-popover'
import type { PickerFieldProps } from './types.js'

const props = defineProps<PickerFieldProps & {
  id?: string | undefined
  ariaLabel?: string | undefined
  ariaLabelledby?: string | undefined
  describedBy?: string | undefined
  dialogLabel: string
  clearLabel: string
  placeholder: string
  invalidMessage: string
  hint?: string | undefined
  value: string
  formValue?: string | readonly string[] | undefined
  displayValue?: string | undefined
  submit: (value: string) => boolean
  inline?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  invalid?: boolean | undefined
  clearable?: boolean | undefined
  time?: boolean | undefined
  wide?: boolean | undefined
  rangeWidth?: 'months' | 'presets' | 'both' | undefined
  align?: 'start' | 'end' | undefined
}>()
const emit = defineEmits<{ focusPicker: []; openChange: [open: boolean] }>()
const id = useId()
const inputId = computed(() => props.id ?? `${id}-input`)
const root = useTemplateRef<HTMLElement>('root')
const anchor = useTemplateRef<HTMLElement>('anchor')
const popup = useTemplateRef<HTMLElement>('popup')
const content = useTemplateRef<HTMLElement>('content')
const input = useTemplateRef<InstanceType<typeof Input>>('input')
const open = shallowRef(false)
const anchorWidth = shallowRef(0)
const dirty = shallowRef(false)
const invalid = shallowRef(false)
const draft = shallowRef(props.value)
const editing = shallowRef(false)
const displayed = computed(() => !editing.value && !dirty.value ? props.displayValue ?? draft.value : draft.value)
const formValues = computed(() => typeof props.formValue === 'string' ? [props.formValue] : props.formValue ?? [])
let focusPending = false

function setInvalid(value: boolean) {
  invalid.value = value
  input.value?.input?.setCustomValidity(value ? props.invalidMessage : '')
}
function reset() { draft.value = props.value; dirty.value = false; setInvalid(false) }
function focus() { if (props.inline) emit('focusPicker'); else input.value?.focus({ preventScroll: true }) }
function hide(restoreFocus = false) {
  if (open.value) emit('openChange', false)
  open.value = false
  focusPending = false
  if (restoreFocus) focus()
}
function show(focusPicker = false) {
  if (props.disabled || props.inline) return
  if (open.value && focusPicker && style.value.visibility === 'visible') emit('focusPicker')
  else focusPending ||= focusPicker
  if (!open.value) emit('openChange', true)
  open.value = true
}
function edit(value: string) { draft.value = value; dirty.value = true; setInvalid(false) }
function commit() {
  if (!dirty.value || props.disabled || props.readonly) return true
  if (!props.submit(draft.value.trim())) { setInvalid(true); return false }
  dirty.value = false
  setInvalid(false)
  queueMicrotask(() => { if (!dirty.value) reset() })
  return true
}
function inputKey(event: KeyboardEvent) {
  if (event.isComposing || props.disabled) return
  if (event.key === 'ArrowDown') { event.preventDefault(); show(true) }
  if (event.key === 'Enter' && (dirty.value || open.value)) {
    event.preventDefault()
    if (dirty.value) { if (commit()) hide() }
    else show(true)
  } else if (event.key === 'Enter') { event.preventDefault(); show(true) }
}
function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || (!open.value && !dirty.value)) return
  event.preventDefault()
  event.stopPropagation()
  reset()
  hide(true)
}
function dismiss() { commit(); hide() }
function toggle() { if (open.value) { commit(); hide(true) } else show(true) }
function clear() { edit(''); if (commit()) focus() }
function onFocusOut(event: FocusEvent) {
  if (!props.inline && !open.value && !root.value?.contains(event.relatedTarget as Node | null)) commit()
}

watch(() => props.value, reset)
watch(() => props.inline || props.disabled, blocked => { if (blocked) hide() })
watch(anchor, (element, _, onCleanup) => {
  if (!element) return
  const measure = () => { anchorWidth.value = element.getBoundingClientRect().width }
  const Observer = element.ownerDocument.defaultView?.ResizeObserver
  const observer = Observer ? new Observer(measure) : undefined
  observer?.observe(element)
  measure()
  onCleanup(() => observer?.disconnect())
}, { flush: 'post' })
watch(open, (visible, _, onCleanup) => {
  const owner = root.value
  if (!visible || !owner) return
  const outside = (event: Event) => { if (!event.composedPath().includes(owner)) dismiss() }
  owner.ownerDocument.addEventListener('pointerdown', outside, true)
  owner.ownerDocument.addEventListener('focusin', outside, true)
  onCleanup(() => {
    owner.ownerDocument.removeEventListener('pointerdown', outside, true)
    owner.ownerDocument.removeEventListener('focusin', outside, true)
  })
}, { flush: 'post' })

const { style } = useAnchoredPopover(popup, content, anchor, open, () => props.align ?? 'start', dismiss, () => {
  if (!focusPending) return
  focusPending = false
  emit('focusPicker')
}, undefined, { tokenPrefix: 'dropdown-menu', fitAvailableHeight: true })
defineExpose({ open: () => show(), close: hide, focus, reset })
</script>

<template>
  <div ref="root" :class="['palm-ui-date-picker', `palm-ui-field-appearance--${appearance ?? 'filled'}`]" :data-palm-radius="radius" @keydown="escape" @focusout="onFocusOut">
    <template v-if="name">
      <input v-for="(entry, index) in formValues" :key="index" type="hidden" :name="name" :form="form" :disabled="disabled" :value="entry" />
    </template>
    <span v-if="inline && label" class="palm-ui-field__label">{{ label }}</span>
    <template v-if="!inline">
      <label v-if="label" :for="inputId" class="palm-ui-field__label">{{ label }}</label>
      <div ref="anchor" class="palm-ui-date-picker__field">
        <Input :id="inputId" ref="input" :model-value="displayed" :placeholder="placeholder" :disabled="disabled" :readonly="readonly" :size="size" :form="form"
          :aria-label="ariaLabel ?? (!label && !ariaLabelledby ? dialogLabel : undefined)" :aria-labelledby="ariaLabelledby"
          :aria-describedby="[invalid ? `${id}-error` : hint ? `${id}-hint` : '', describedBy].filter(Boolean).join(' ') || undefined"
          :aria-invalid="invalid || props.invalid || undefined" role="combobox" aria-haspopup="dialog" :aria-expanded="open" :aria-controls="open ? `${id}-panel` : undefined"
          autocomplete="off" @update:model-value="edit" @click="show()" @focus="editing = true" @keydown="inputKey"
          @blur="editing = false">
          <template #trailing>
            <button v-if="clearable && draft && !readonly" type="button" class="palm-ui-input-action" :disabled="disabled" :aria-label="clearLabel" @click="clear"><IconX :size="16" aria-hidden="true" /></button>
            <button type="button" class="palm-ui-input-action" :disabled="disabled" :aria-label="dialogLabel" :aria-expanded="open" :aria-controls="open ? `${id}-panel` : undefined" aria-haspopup="dialog" @click="toggle">
              <IconClock v-if="time" :size="16" aria-hidden="true" /><IconCalendar v-else :size="16" aria-hidden="true" />
            </button>
          </template>
        </Input>
      </div>
      <span v-if="invalid" :id="`${id}-error`" class="palm-ui-field__error" aria-live="polite">{{ invalidMessage }}</span>
      <span v-else-if="hint" :id="`${id}-hint`" class="palm-ui-field__hint">{{ hint }}</span>
    </template>
    <div v-if="inline || open" :id="`${id}-panel`" ref="popup" :popover="inline ? undefined : 'manual'"
      :class="inline ? 'palm-ui-date-picker__inline' : 'palm-ui-dropdown-menu palm-ui-date-picker__popup'" :role="inline ? undefined : 'dialog'"
      :aria-label="inline ? undefined : dialogLabel" :style="inline ? undefined : style">
      <div ref="content" :style="inline ? undefined : { '--palm-ui-date-picker-anchor-width': `${anchorWidth}px` }"
        :class="inline ? undefined : ['palm-ui-dropdown-menu__content palm-ui-date-picker__content', time && 'palm-ui-date-picker__content--time', wide && 'palm-ui-date-picker__content--wide', rangeWidth && `palm-ui-date-picker__content--range-${rangeWidth}`]"><slot /></div>
    </div>
  </div>
</template>

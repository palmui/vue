<script setup lang="ts">
import { IconChevronDown, IconMinus } from '@tabler/icons-vue'
import { ColorPicker as PickerEngine } from '@shelamkoff/color-picker'
import { normalizeColor as toHex, colorPickerLabels, applyColorPickerLabels } from '@palmui/color-picker'
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useAnchoredPopover } from '@palmui/vue-popover'
import type { ColorPickerProps } from './color-picker.types.js'

const { label, appearance = 'filled', size, radius, clearable = false, disabled = false, readonly = false, locale = 'en' } = defineProps<ColorPickerProps>()
const model = defineModel<string | null>()
const id = useId()
const open = shallowRef(false)
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const popup = useTemplateRef<HTMLElement>('popup')
const content = useTemplateRef<HTMLElement>('content')
const blocked = computed(() => disabled || readonly)
const copy = computed(() => colorPickerLabels(locale, label))
const triggerLabel = computed(() => copy.value.trigger)
const color = computed(() => toHex(model.value))
const valueLabel = computed(() => color.value ?? copy.value.empty)


let engine: PickerEngine | undefined
let focusPending = false

function close(restoreFocus = false) {
  if (!open.value) return
  open.value = false
  focusPending = false
  engine?.close()
  if (restoreFocus) trigger.value?.focus({ preventScroll: true })
}

function toggle() {
  if (blocked.value) return
  if (open.value) close()
  else {
    focusPending = true
    open.value = true
  }
}

function commit(value: string | null) {
  if (blocked.value || !open.value) return
  model.value = value
  close(true)
}

function syncLabels(element: HTMLElement) { applyColorPickerLabels(element, locale) }

function handleEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.isComposing) return
  event.preventDefault()
  event.stopPropagation()
  close(true)
}

watch(content, (mount, _, onCleanup) => {
  if (!mount) return
  const picker = new PickerEngine({ onApply: value => commit(toHex(value)), onRemove: () => { if (clearable) commit(null) } })
  engine = picker
  const { element } = picker
  mount.append(element)
  syncLabels(element)
  picker.open(color.value && model.value ? model.value : '#808080')

  const document = mount.ownerDocument
  const dismissOutside = (event: Event) => {
    const path = event.composedPath()
    if (popup.value && !path.includes(popup.value) && trigger.value && !path.includes(trigger.value)) close()
  }
  document.addEventListener('pointerdown', dismissOutside, true)
  document.addEventListener('focusin', dismissOutside, true)
  onCleanup(() => {
    document.removeEventListener('pointerdown', dismissOutside, true)
    document.removeEventListener('focusin', dismissOutside, true)
    picker.destroy()
    engine = undefined
  })
}, { flush: 'post' })

watch(model, value => {
  if (open.value && engine) engine.open(color.value && value ? value : '#808080')
})
watch(() => locale, () => { if (engine) syncLabels(engine.element) })
watch(blocked, blocked => { if (blocked) close() })

const { style } = useAnchoredPopover(popup, content, trigger, open, 'center', () => close(), () => {
  if (!focusPending) return
  focusPending = false
  engine?.element.querySelector<HTMLElement>('.oe-color-sv')?.focus({ preventScroll: true })
}, undefined, { tokenPrefix: 'dropdown-menu' })
</script>

<template>
  <div class="palm-ui-color-picker" :class="[`palm-ui-field-appearance--${appearance}`, size && `palm-ui-field-size--${size}`]" :data-palm-radius="radius">
    <label v-if="label" :for="`${id}-trigger`" class="palm-ui-field__label">{{ label }}</label>
    <button :id="`${id}-trigger`" ref="trigger" type="button" class="palm-ui-input palm-ui-color-picker__trigger" :disabled="disabled" :aria-disabled="readonly || undefined"
      :aria-label="`${triggerLabel} ${valueLabel}`" aria-haspopup="dialog" :aria-expanded="open"
      :aria-controls="open ? `${id}-picker` : undefined" @click="toggle">
      <span class="palm-ui-color-picker__swatch" :class="{ 'palm-ui-color-picker__swatch--empty': !color }" aria-hidden="true">
        <span v-if="color" :style="{ backgroundColor: color }" />
        <IconMinus v-else :size="14" />
      </span>
      <span class="palm-ui-color-picker__value">{{ valueLabel }}</span>
      <IconChevronDown class="palm-ui-color-picker__chevron" :size="16" aria-hidden="true" />
    </button>
    <div v-if="open" :id="`${id}-picker`" ref="popup" popover="manual" class="palm-ui-dropdown-menu palm-ui-color-picker__popup"
      :data-clearable="clearable" role="dialog" :aria-label="copy.picker" :style="style" @keydown.capture="handleEscape">
      <div ref="content" class="palm-ui-dropdown-menu__content palm-ui-color-picker__content"></div>
    </div>
  </div>
</template>

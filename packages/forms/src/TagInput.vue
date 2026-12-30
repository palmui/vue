<script setup lang="ts">
import { computed, nextTick, shallowRef, useAttrs, useId, useTemplateRef, watch, watchEffect } from 'vue'
import { IconX } from '@tabler/icons-vue'
import Field from './Field.vue'
import { disableLeavingControl } from '@palmui/vue-popover'
import { tagSeparator } from '@palmui/forms'
import { useFormReset } from '@palmui/vue-core'
import { useSelectPopup } from '@palmui/vue-select'
import { useTagInput } from './tag-input/useTagInput.js'
import type { TagInputProps, TagInputRejectReason, TagInputSuggestion } from './tag-input/types.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<TagInputProps>(), {
  label: 'Теги', placeholder: 'Добавить тег', delimiters: () => [',', ';'],
  chipVariant: 'solid', backspace: 'edit', editable: true, addOnBlur: true, addOnPaste: true,
})
const model = defineModel<readonly string[]>()
const emit = defineEmits<{ reject: [tag: string, reason: TagInputRejectReason] }>()
defineSlots<{
  tag?(props: { tag: string; label: string }): unknown
  option?(props: { option: TagInputSuggestion; active: boolean }): unknown
}>()

const attrs = useAttrs()
const box = useTemplateRef<HTMLElement>('box')
const input = useTemplateRef<HTMLInputElement>('input')
const editors = useTemplateRef<HTMLInputElement[]>('editor')
const popup = useTemplateRef<HTMLElement>('popup')
const listId = `tag-input-list-${useId()}`
const feedback = shallowRef<{ tag: string; reason: TagInputRejectReason }>()
const state = useTagInput(props, model, (tag, reason) => {
  feedback.value = { tag, reason }
  emit('reject', tag, reason)
})
const { values, draft, editing, issue, status, locked, atLimit, suggestions, options, message, display } = state
const chips = computed(() => {
  const counts = new Map<string, number>()
  return values.value.map(tag => {
    const occurrence = counts.get(tag) ?? 0
    counts.set(tag, occurrence + 1)
    return { tag, key: `${occurrence}:${tag}` }
  })
})
const editText = shallowRef('')
const requested = shallowRef(false)
const active = shallowRef(-1)
const expanded = computed(() => requested.value && !locked.value && !atLimit.value && options.value.length > 0)
const fieldError = computed(() => props.error || issue.value)
const fieldHint = computed(() => atLimit.value ? message('limit') : props.hint)
const joiner = computed(() => `${props.delimiters.find(Boolean) ?? ','} `)
const separator = computed(() => tagSeparator(props.delimiters))
const pasteSeparator = computed(() => tagSeparator([...props.delimiters, '\r', '\n', '\t']))
const { style, placement, update } = useSelectPopup(box, expanded, popup, { onAnchorHidden: close })

function inputAttrs() {
  const { class: _class, style: _style, id: _id, type: _type, value: _value,
    defaultValue: _default, 'aria-describedby': _description, ...native } = attrs
  return native
}

const optionId = (index: number) => `${listId}-${index}`
const focus = (options?: FocusOptions) => input.value?.focus(options)
function focusTag(index: number) {
  const button = box.value?.querySelector<HTMLButtonElement>(`.palm-ui-tag-input__chip:not([inert]) [data-tag-index="${index}"]`)
  if (button) button.focus({ preventScroll: true })
  else focus({ preventScroll: true })
}

function leaveChip(element: Element) {
  if (!(element instanceof HTMLElement)) return
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = element
  disableLeavingControl(element)
  Object.assign(element.style, {
    left: `${offsetLeft}px`, top: `${offsetTop}px`, width: `${offsetWidth}px`, height: `${offsetHeight}px`,
  })
}

watch(feedback, (entry, _, onCleanup) => {
  if (!entry) return
  const duplicate = entry.reason === 'duplicate'
  const index = duplicate ? state.indexOfTag(entry.tag) : -1
  const element = duplicate
    ? box.value?.querySelector<HTMLElement>(`[data-chip-index="${index}"]:not([inert])`)
    : editing.value ? editors.value?.[0] : input.value
  const view = element?.ownerDocument.defaultView
  if (!element || !view || typeof element.animate !== 'function') return
  const preference = view.matchMedia('(prefers-reduced-motion: reduce)')
  if (preference.matches) return
  const css = view.getComputedStyle(element)
  const time = css.getPropertyValue('--palm-motion-duration-normal').trim()
  const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
  if (!Number.isFinite(duration) || duration <= 0) return
  const frames = duplicate
    ? [{ scale: '1' }, { scale: '1.09', offset: .45 }, { scale: '1' }]
    : [{ translate: '0' }, { translate: '-3px' }, { translate: '3px' }, { translate: '-2px' }, { translate: '0' }]
  const animation = element.animate(frames, { duration, easing: css.getPropertyValue('--palm-motion-easing-standard').trim() || 'ease-out' })
  animation.id = duplicate ? 'palm-ui-tag-input-duplicate' : 'palm-ui-tag-input-reject'
  const preferenceChanged = () => { if (preference.matches) animation.cancel() }
  preference.addEventListener('change', preferenceChanged)
  onCleanup(() => { preference.removeEventListener('change', preferenceChanged); animation.cancel() })
}, { flush: 'post' })

function close() {
  requested.value = false
  active.value = -1
}

function show() {
  requested.value = Boolean(props.openOnFocus || draft.value.trim())
}

watch(options, list => {
  active.value = props.restrictToSuggestions && draft.value.trim() ? list.findIndex(option => !option.disabled) : -1
})
watch([locked, atLimit], ([unavailable, full]) => { if (unavailable || full) close() })
watch(popup, element => {
  if (!element) return
  if (typeof element.showPopover === 'function') element.showPopover()
  else element.removeAttribute('popover')
  update()
}, { flush: 'post' })

function commit(entries: readonly string[], remainder = '') {
  const { added, rejected } = state.append(entries)
  draft.value = [...rejected, remainder].filter(Boolean).join(joiner.value)
  close()
  return added > 0 && !rejected.length
}

function commitDraft() {
  return commit(props.addOnPaste && separator.value ? draft.value.split(separator.value) : [draft.value])
}

function readInput(event: Event) {
  if (locked.value || atLimit.value || (event as InputEvent).isComposing) return
  const element = event.target as HTMLInputElement
  if (element.value === draft.value) return
  feedback.value = undefined
  state.setDraft(element.value)
  const split = props.addOnPaste || (event as InputEvent).inputType !== 'insertFromPaste' ? separator.value : undefined
  const parts = split ? element.value.split(split) : [element.value]
  if (parts.length > 1) {
    commit(parts.slice(0, -1), parts.at(-1))
    element.value = draft.value
  }
  show()
}

function paste(event: ClipboardEvent) {
  if (!props.addOnPaste || locked.value || atLimit.value || !pasteSeparator.value) return
  const text = event.clipboardData?.getData('text/plain') ?? ''
  if (!pasteSeparator.value.test(text)) return
  event.preventDefault()
  const element = event.target as HTMLInputElement
  const combined = element.value.slice(0, element.selectionStart ?? 0) + text + element.value.slice(element.selectionEnd ?? element.value.length)
  commit(combined.split(pasteSeparator.value))
}

function choose(option: TagInputSuggestion) {
  if (locked.value || atLimit.value || option.disabled) return false
  const committed = commit([option.value])
  focus({ preventScroll: true })
  if (committed && props.openOnFocus) requested.value = true
  return committed
}

function moveOption(step: number) {
  const enabled = options.value.flatMap((option, index) => option.disabled ? [] : [index])
  if (!enabled.length) return false
  requested.value = true
  const current = enabled.indexOf(active.value)
  const index = current < 0 ? (step > 0 ? 0 : enabled.length - 1) : (current + step + enabled.length) % enabled.length
  active.value = enabled[index]!
  void nextTick(() => (popup.value?.getRootNode() as Document | ShadowRoot | undefined)?.getElementById(optionId(active.value))?.scrollIntoView({ block: 'nearest' }))
  return true
}

function backwardsKey(element: HTMLElement) {
  return element.ownerDocument.defaultView?.getComputedStyle(element).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
}

function inputKey(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || locked.value) return
  const element = event.currentTarget as HTMLInputElement
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !atLimit.value && moveOption(event.key === 'ArrowDown' ? 1 : -1)) {
    event.preventDefault()
  } else if (event.key === 'Escape' && expanded.value) {
    event.preventDefault()
    event.stopPropagation()
    close()
  } else if (event.key === 'Enter' && !atLimit.value) {
    const option = expanded.value ? options.value[active.value] : undefined
    if (!option && !draft.value.trim()) return
    event.preventDefault()
    const accepted = option ? choose(option) : commitDraft()
    if (accepted && (event.ctrlKey || event.metaKey)) void nextTick(() => element.form?.requestSubmit())
  } else if (values.value.length && event.key === backwardsKey(element) && element.selectionStart === 0 && element.selectionEnd === 0) {
    event.preventDefault()
    close()
    focusTag(values.value.length - 1)
  } else if (!draft.value && values.value.length && event.key === 'Backspace') {
    event.preventDefault()
    const index = values.value.length - 1
    if (props.backspace === 'select') focusTag(index)
    else {
      const last = values.value[index]!
      state.remove(index)
      if (props.backspace === 'edit') state.setDraft(last)
    }
    close()
  }
}

function remove(index: number, fromKeyboard = false) {
  feedback.value = undefined
  state.remove(index)
  if (fromKeyboard) void nextTick(() => focusTag(Math.min(index, values.value.length - 1)))
  else focus({ preventScroll: true })
}

function edit(index: number) {
  if (!input.value || input.value.matches(':disabled')) return
  if (!state.startEdit(index)) return
  close()
  editText.value = values.value[index]!
  void nextTick(() => {
    const editor = editors.value?.[0]
    editor?.focus({ preventScroll: true })
    editor?.select()
  })
}

function editOnTouch(event: PointerEvent, index: number) {
  if (event.pointerType === 'touch') edit(index)
}

function tagKey(event: KeyboardEvent, index: number) {
  const backwards = backwardsKey(event.currentTarget as HTMLElement)
  const forwards = backwards === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft'
  if (event.key === 'F2' && props.editable) edit(index)
  else if (event.key === 'Delete' || event.key === 'Backspace') remove(index, true)
  else if (event.key === backwards) focusTag(Math.max(0, index - 1))
  else if (event.key === forwards) focusTag(index + 1)
  else if (event.key === 'Home') focusTag(0)
  else if (event.key === 'End') focusTag(values.value.length - 1)
  else if (event.key === 'Escape') focus({ preventScroll: true })
  else return
  event.preventDefault()
}

function editKey(event: KeyboardEvent, index: number) {
  if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return
  event.preventDefault()
  event.stopPropagation()
  if (event.key === 'Escape') state.cancelEdit()
  else if (!state.saveEdit(editText.value)) return
  void nextTick(() => focusTag(Math.min(index, values.value.length - 1)))
}

function clearEditFeedback() {
  feedback.value = undefined
  issue.value = ''
}

function leave(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (box.value?.contains(next) || popup.value?.contains(next)) return
  close()
  if (props.addOnBlur && !locked.value && !atLimit.value && draft.value.trim()) commitDraft()
}

function clear() {
  feedback.value = undefined
  state.clear()
  close()
  focus({ preventScroll: true })
}

useFormReset(input, () => { feedback.value = undefined; close(); state.reset() }, () => props.form, {
  state: () => [values.value, draft.value, editing.value, editText.value],
  restore: () => {
    if (input.value) input.value.value = draft.value
    const editor = editors.value?.[0]
    if (editing.value && editor) editor.value = editText.value
  },
})
watchEffect(() => {
  input.value?.setCustomValidity(props.required && !locked.value && !values.value.length ? message('required') : '')
}, { flush: 'post' })
defineExpose({ input, focus })
</script>

<template>
  <Field v-slot="{ id, invalid, describedBy }" class="palm-ui-tag-input" :class="attrs.class" :style="attrs.style"
    :control-id="typeof attrs.id === 'string' ? attrs.id : undefined" :label="label" :hint="fieldHint"
    :error="fieldError" :size="size" :appearance="appearance" :required="required">
    <div
      ref="box" class="palm-ui-input palm-ui-tag-input__box" :data-chip-variant="chipVariant"
      :data-disabled="disabled || undefined" :aria-invalid="invalid || undefined" @focusout="leave" @click.self="focus()"
    >
      <TransitionGroup name="palm-ui-tag-chip" @before-leave="leaveChip">
        <span v-for="({ tag, key }, index) in chips" :key="key" class="palm-ui-tag-input__chip" :data-chip-index="index">
          <input
            v-if="editing?.index === index" ref="editor" v-model="editText" class="palm-ui-tag-input__editor" type="text"
            :aria-label="message('edit', display(tag))" :aria-invalid="invalid || undefined" :aria-describedby="describedBy"
            @input="clearEditFeedback" @blur="state.cancelEdit()" @keydown="editKey($event, index)"
          />
          <template v-else>
            <span class="palm-ui-tag-input__label" :title="display(tag)" @dblclick="edit(index)" @pointerup="editOnTouch($event, index)">
              <slot name="tag" :tag="tag" :label="display(tag)">{{ display(tag) }}</slot>
            </span>
            <button
              v-if="!locked" type="button" class="palm-ui-tag-input__remove" :data-tag-index="index" tabindex="-1"
              :aria-label="message('remove', display(tag))" @click="remove(index)" @keydown="tagKey($event, index)"
            ><IconX aria-hidden="true" /></button>
          </template>
        </span>
      </TransitionGroup>
      <input
        v-bind="inputAttrs()" :id="id" ref="input" type="text" class="palm-ui-tag-input__editor palm-ui-tag-input__draft"
        :role="suggestions.length ? 'combobox' : undefined" :aria-expanded="suggestions.length ? expanded : undefined"
        :aria-controls="expanded ? listId : undefined" :aria-activedescendant="expanded && active >= 0 ? optionId(active) : undefined"
        :aria-autocomplete="suggestions.length ? 'list' : undefined"
        :aria-describedby="[describedBy, attrs['aria-describedby']].filter(Boolean).join(' ') || undefined"
        :aria-invalid="invalid || undefined" :aria-required="required || undefined"
        :form="form" :value="draft" :disabled="disabled" :readonly="readonly || atLimit"
        :placeholder="atLimit || readonly ? '' : placeholder" autocomplete="off" enterkeyhint="done"
        @focus="show" @click="show" @input="readInput" @compositionend="readInput" @paste="paste" @keydown="inputKey"
      />
      <button v-if="clearable && !locked && (values.length || draft)" type="button" class="palm-ui-tag-input__clear"
        :aria-label="message('clear')" @click="clear"><IconX aria-hidden="true" /></button>
    </div>
    <Transition name="palm-ui-dropdown-motion" @before-leave="disableLeavingControl">
      <div v-if="expanded" :id="listId" ref="popup" class="palm-ui-dropdown-menu palm-ui-dropdown-menu--animated palm-ui-tag-input__popup" role="listbox"
        :aria-label="message('suggestions')" popover="manual" :data-placement="placement" :style="style" @mousedown.prevent>
        <div v-for="(option, index) in options" :id="optionId(index)" :key="option.value"
          class="palm-ui-dropdown-menu__item palm-ui-tag-input__option" role="option"
          :aria-selected="index === active" :aria-disabled="option.disabled || undefined" @click="choose(option)">
          <slot name="option" :option="option" :active="index === active">
            <span>{{ option.label ?? option.value }}</span>
            <span v-if="option.description" class="palm-ui-tag-input__option-description">{{ option.description }}</span>
          </slot>
        </div>
      </div>
    </Transition>
    <input v-for="(tag, index) in name ? values : []" :key="index" type="hidden" :name="name" :value="tag" :form="form" :disabled="disabled" />
    <span class="palm-ui-tag-input__status" role="status">{{ status }}</span>
  </Field>
</template>

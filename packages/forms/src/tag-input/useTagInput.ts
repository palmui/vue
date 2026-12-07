import { computed, shallowRef, watch, type Ref } from 'vue'
import { cleanTag, createTagInputRules, tagKey, tagInputLabels, type TagInputLabels, type TagInputRejectReason, type TagRejection } from '@palmui/forms'
import type { TagInputProps } from './types.js'

export function useTagInput(
  props: TagInputProps,
  model: Ref<readonly string[] | undefined>,
  reject: (value: string, reason: TagInputRejectReason) => void,
) {
  const initial = [...(model.value ?? props.defaultValue ?? [])]
  const values = computed(() => model.value ?? initial)
  const draft = shallowRef('')
  const editing = shallowRef<{ index: number; original: string }>()
  const issue = shallowRef('')
  const status = shallowRef('')
  const locked = computed(() => Boolean(props.disabled || props.readonly))
  const rules = computed(() => createTagInputRules({
    ...(props.suggestions !== undefined ? { suggestions: props.suggestions } : {}),
    ...(props.max !== undefined ? { max: props.max } : {}),
    ...(props.allowDuplicates !== undefined ? { allowDuplicates: props.allowDuplicates } : {}),
    ...(props.restrictToSuggestions !== undefined ? { restrictToSuggestions: props.restrictToSuggestions } : {}),
    ...(props.transform !== undefined ? { transform: props.transform } : {}),
    ...(props.validate !== undefined ? { validate: props.validate } : {}),
  }))
  const atLimit = computed(() => rules.value.max > 0 && values.value.length >= rules.value.max)
  const messages = computed(() => ({ ...tagInputLabels, ...props.labels }))
  const suggestions = computed(() => rules.value.suggestions)
  const options = computed(() => rules.value.filter(draft.value, values.value))

  function message(key: keyof TagInputLabels, tag = '') {
    return messages.value[key].replace(/\{tag\}|\{max\}/g, token => token === '{tag}' ? tag : String(rules.value.max))
  }

  const display = (value: string) => rules.value.display(value)
  function indexOfTag(value: string) {
    const key = tagKey(value)
    return values.value.findIndex((tag, index) => index !== editing.value?.index && tagKey(tag) === key)
  }

  function setDraft(value: string) {
    draft.value = value
    issue.value = ''
  }

  function report(rejection: TagRejection) {
    issue.value = rejection.detail || message(rejection.reason, rejection.value)
    reject(rejection.value, rejection.reason)
  }

  function append(entries: readonly string[]) {
    if (locked.value) return { rejected: [...entries], added: 0 }
    const result = rules.value.append(entries, values.value)
    issue.value = ''
    for (const rejection of result.rejections) report(rejection)
    if (result.added.length) {
      model.value = result.values
      status.value = message('added', result.added.map(display).join(', '))
      if (!result.rejected.length) issue.value = ''
    }
    return { rejected: result.rejected, added: result.added.length }
  }

  function remove(index: number) {
    const value = values.value[index]
    if (locked.value || value === undefined) return
    model.value = values.value.filter((_, position) => position !== index)
    issue.value = ''
    status.value = message('removed', display(value))
  }

  function startEdit(index: number) {
    const original = values.value[index]
    if (locked.value || !props.editable || original === undefined) return false
    issue.value = ''
    editing.value = { index, original }
    return true
  }

  function cancelEdit() {
    editing.value = undefined
    issue.value = ''
  }

  function saveEdit(text: string) {
    const current = editing.value
    if (!current || locked.value) return false
    if (values.value[current.index] !== current.original) {
      cancelEdit()
      return false
    }
    if (!cleanTag(text)) {
      cancelEdit()
      remove(current.index)
      return true
    }
    const rest = values.value.filter((_, index) => index !== current.index)
    const result = rules.value.candidate(text, rest)
    if (!result.accepted) { report(result.rejection); return false }
    cancelEdit()
    if (result.value !== current.original) {
      model.value = values.value.map((tag, index) => index === current.index ? result.value : tag)
      status.value = message('added', display(result.value))
    }
    return true
  }

  function clear() {
    if (locked.value) return
    cancelEdit()
    setDraft('')
    model.value = []
    status.value = message('cleared')
  }

  function reset() {
    cancelEdit()
    setDraft('')
    model.value = [...initial]
    status.value = ''
  }

  watch(values, list => {
    const current = editing.value
    if (current && list[current.index] !== current.original) cancelEdit()
  })
  watch(locked, value => { if (value) cancelEdit() })

  return {
    values, draft, editing, issue, status, locked, atLimit, suggestions, options,
    message, display, indexOfTag, setDraft, append, remove, startEdit, cancelEdit, saveEdit, clear, reset,
  }
}

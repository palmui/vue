<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { IconCheck, IconChevronDown, IconChevronLeft, IconChevronRight, IconFilter, IconPlus } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { Input } from '@palmui/vue-forms'
import { Spinner } from '@palmui/vue-primitives'
import FilterChips from './data-filters/FilterChips.vue'
import FilterFacetOptions from './data-filters/FilterFacetOptions.vue'
import FilterGroupRows from './data-filters/FilterGroupRows.vue'
import FilterOperatorMenu from './data-filters/FilterOperatorMenu.vue'
import FilterRuleEditor from './data-filters/FilterRuleEditor.vue'
import FilterSurface from './data-filters/FilterSurface.vue'
import { defaultFilterLabels, defaultFilterOperatorLabels } from '@palmui/filters'
import { emptyFilter, filterOperators, serializeFilter, filterRuleCount, createFilterPresentation, filterLocale, createFilterEditorState, reduceFilterEditor, filterEditorValid, filterEditorInstantChoice, filterEditorChanged, equalFilterExpressions, type FilterEditorAction, type FilterEditorMode, type FilterEditorConfig } from '@palmui/filters'
import type { FilterCalendarSelection } from '@palmui/filters/calendar'
import type { DataFiltersProps, FilterCombinator, FilterExpression, FilterField, FilterNode, FilterRule, FilterValueSlot, FilterView } from './data-filters/types.js'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<DataFiltersProps>(), {
  variant: 'conditions', applyMode: 'instant', size: 'sm', radius: 'sm', tone: 'accent', allowOr: true,
  allowGroups: true, responsive: true, locale: 'ru-RU',
})
const model = defineModel<FilterExpression>({ default: emptyFilter })
const emit = defineEmits<{ apply: [filter: FilterExpression]; 'select-view': [view: FilterView | null] }>()
const slots = defineSlots<{ value?(props: FilterValueSlot): unknown }>()
const labels = computed(() => ({ ...defaultFilterLabels, ...props.labels }))
const operators = computed(() => ({ ...defaultFilterOperatorLabels, ...props.operatorLabels }))
const locale = computed(() => filterLocale(props.locale))
const fields = computed(() => new Map(props.fields.map(field => [field.id, field])))
const trigger = useTemplateRef<InstanceType<typeof Button>>('trigger')
const surface = useTemplateRef<InstanceType<typeof FilterSurface>>('surface')
const ruleEditor = useTemplateRef<InstanceType<typeof FilterRuleEditor>>('ruleEditor')
const popupId = `palm-ui-data-filters-${useId()}`
const actionOpener = shallowRef<HTMLElement | null>(null)
const editor = shallowRef(createFilterEditorState(model.value))
// The popover and sheet share the draft for the current editing revision.
const dateDraft = shallowRef<FilterCalendarSelection>()
const editorConfig = (): FilterEditorConfig => ({
  fields: fields.value, variant: props.variant, applyMode: props.applyMode,
  allowOr: props.allowOr, allowGroups: props.allowGroups, disabled: props.disabled, customValue: Boolean(slots.value),
})
const chipOpener = computed(() => editor.value.chipId ?? undefined)
const open = computed({ get: () => editor.value.open, set: value => { if (!value) dispatch({ type: 'close' }, false) } })
const draft = computed(() => editor.value.draft)
const mode = computed(() => editor.value.mode)
const step = computed(() => editor.value.step)
const editing = computed(() => editor.value.editing)
const createGroup = computed(() => editor.value.createGroup)
const query = computed({ get: () => editor.value.query, set: value => dispatch({ type: 'query', query: value }, false) })
const fieldLayout = computed(() => props.variant === 'fields')
const visibleChips = computed(() => {
  const limit = Math.floor(props.maxChips ?? 0)
  return limit > 0 ? model.value.rules.slice(0, limit) : model.value.rules
})
const field = computed(() => editing.value ? fields.value.get(editing.value.field) : undefined)
const dateSelection = computed<FilterCalendarSelection>(() => {
  if (dateDraft.value !== undefined) return dateDraft.value
  const { operator, value } = editing.value ?? {}
  if (operator !== 'between') return typeof value === 'string' ? value : null
  const [start, end] = Array.isArray(value) ? value : []
  return [typeof start === 'string' ? start : null, typeof end === 'string' ? end : null]
})
const surfaceTitle = computed(() => {
  if (mode.value === 'views') return labels.value.views
  if (step.value === 'field') return createGroup.value ? labels.value.addGroup : labels.value.chooseField
  if (step.value === 'rule' && field.value) return field.value.label
  if (step.value === 'review') return labels.value.apply
  return labels.value.advanced
})
const triggerExpanded = computed(() => open.value && actionOpener.value === trigger.value?.button)
const valid = computed(() => !ruleEditor.value?.hasInvalidNumericDraft && filterEditorValid(editor.value, editorConfig()))
const facetOptionsField = computed(() => {
  const item = field.value
  const operator = editing.value?.operator
  if (slots.value || !item || operator === 'empty' || operator === 'notEmpty') return undefined
  if (item.type === 'boolean') return item
  if ((item.type === 'select' || item.type === 'multi-select') && !item.loadOptions && !item.searchOptions) return item
})
const instantChoiceChip = computed(() => filterEditorInstantChoice(editor.value, editorConfig()))
const availableFields = computed(() => [...fields.value.values()].filter(item => filterOperators(item).length))
const filteredFields = computed(() => {
  const match = query.value.trim().toLocaleLowerCase(locale.value)
  return availableFields.value.filter(item => `${item.label} ${item.id}`.toLocaleLowerCase(locale.value).includes(match))
})
const activeView = computed(() => props.views?.find(view => serializeFilter(view.filter) === serializeFilter(model.value)))
const count = computed(() => filterRuleCount(model.value))
const changed = computed(() => filterEditorChanged(editor.value))
const presentation = computed(() => createFilterPresentation({ fields: fields.value, locale: locale.value, labels: labels.value, operatorLabels: operators.value }))
const ruleParts = (rule: FilterRule) => presentation.value.ruleParts(rule)
const describe = (node: FilterNode) => presentation.value.describe(node)
function dispatch(action: FilterEditorAction, restore = true) {
  const previous = editor.value
  const result = reduceFilterEditor(previous, action, editorConfig())
  editor.value = result.state
  const proposed = result.publish
  if (proposed !== undefined) {
    model.value = proposed
    emit('apply', proposed)
    // The parent is authoritative. A rejected or transformed proposal must not leave a stale editor.
    void nextTick(() => {
      if (editor.value.applied === proposed && !equalFilterExpressions(model.value, proposed)) {
        dispatch({ type: 'externalModel', model: model.value }, false)
      }
    })
  }
  if (result.selectedView !== undefined) emit('select-view', result.selectedView)
  if (restore && previous.open && !editor.value.open) surface.value?.close()
}
function show(next: FilterEditorMode, event: MouseEvent, chipId?: string, review = false) {
  if (props.disabled) return false
  const element = event.currentTarget as HTMLElement
  if (open.value && actionOpener.value === element) { surface.value?.close(); return false }
  const previous = editor.value
  actionOpener.value = element
  dispatch({ type: 'open', mode: next, chipId, review })
  return editor.value.open && editor.value !== previous
}
function showReview(event: MouseEvent) {
  return show(fieldLayout.value ? 'facet' : 'panel', event, undefined, fieldLayout.value)
}
function setCombinator(id: string | undefined, combinator: FilterCombinator) {
  dispatch({ type: 'combinator', groupId: id, combinator })
}
function remove(id: string, event?: MouseEvent) {
  if (!open.value && event && props.applyMode === 'apply' && !showReview(event)) return
  const wasOpen = open.value
  dispatch({ type: 'remove', id })
  if (open.value) void nextTick(() => surface.value?.focusStep())
  else if (!wasOpen) void nextTick(() => trigger.value?.focus({ preventScroll: true }))
}
function clear(event?: MouseEvent) {
  if (!open.value && event && props.applyMode === 'apply' && !showReview(event)) return
  const wasOpen = open.value
  dispatch({ type: 'clear' })
  if (open.value) void nextTick(() => surface.value?.focusStep())
  else if (!wasOpen) void nextTick(() => trigger.value?.focus({ preventScroll: true }))
}
function startField(groupId?: string, newGroup = false) { dispatch({ type: 'startField', groupId, newGroup }) }
function add(event: MouseEvent) { show('quick', event) }
function chooseField(field: FilterField) { dispatch({ type: 'chooseField', fieldId: field.id }) }
function edit(rule: FilterRule) { dispatch({ type: 'edit', ruleId: rule.id }) }
function editChip(node: FilterNode, event: MouseEvent) {
  show(node.kind === 'group' ? 'panel' : fieldLayout.value ? 'facet' : 'quick', event, node.id)
}
function updateOperator(rule: FilterRule) {
  if (editing.value?.id !== rule.id || editing.value.field !== rule.field) return
  dispatch({ type: 'operator', operator: rule.operator, revision: editor.value.revision })
}
function updateValue(rule: FilterRule, revision: number, immediateChoice = false) {
  if (editing.value?.id !== rule.id || editing.value.field !== rule.field || editing.value.operator !== rule.operator) return
  dispatch({ type: 'value', value: rule.value, revision, immediateChoice }, true)
}
function updateChoice(rule: FilterRule, revision: number) { updateValue(rule, revision, true) }
function updateEditing(rule: FilterRule, revision: number) { updateValue(rule, revision) }
function updateDateSelection(selection: FilterCalendarSelection, revision: number) {
  const rule = editing.value
  if (!rule || field.value?.type !== 'date' || editor.value.revision !== revision || props.disabled) return
  dateDraft.value = selection
  const value = typeof selection === 'string' || selection === null ? selection
    : selection[0] && selection[1] ? [selection[0], selection[1]] : null
  updateValue({ ...rule, value }, revision)
}
function commitRule() { if (valid.value) dispatch({ type: 'commitRule' }) }
function back() { dispatch({ type: 'back' }) }
function startGroup() { startField(undefined, true) }
function toggleCombinator(event: MouseEvent) {
  const combinator = model.value.combinator === 'and' ? 'or' : 'and'
  if (combinator === 'or' && !props.allowOr) return
  if (props.applyMode === 'apply' && !show('panel', event)) return
  setCombinator(undefined, combinator)
}
function apply() { dispatch({ type: 'apply' }) }
async function recoverFocus() {
  await nextTick()
  if (open.value) return
  const opener = actionOpener.value
  if (opener?.isConnected) {
    opener.focus({ preventScroll: true })
    if ((opener.getRootNode() as Document | ShadowRoot).activeElement === opener) return
  }
  trigger.value?.focus({ preventScroll: true })
}
function selectView(view: FilterView | null) { dispatch({ type: 'selectView', view }) }
function submitRule(event: KeyboardEvent) {
  const input = event.target
  if (!event.defaultPrevented && !event.isComposing && input instanceof HTMLInputElement && input.type !== 'search' &&
    !input.matches('[role="combobox"], :is([type="checkbox"], [type="radio"])') && valid.value) {
    event.preventDefault()
    commitRule()
  }
}

watch(() => [props.variant, props.applyMode, props.responsive], () => { open.value = false })
watch(() => props.disabled, disabled => { if (disabled) open.value = false })
watch(() => editor.value.revision, () => { dateDraft.value = undefined }, { flush: 'sync' })
watch(model, next => dispatch({ type: 'externalModel', model: next }, false), { flush: 'sync' })
</script>

<template>
  <div class="palm-ui-data-filters" :class="`palm-ui-tone--${tone}`" :data-variant="variant" :data-size="size" :data-radius="radius" v-bind="$attrs">
    <div class="palm-ui-data-filters__toolbar">
      <Button v-if="views?.length" class="palm-ui-data-filters__views" :size="size" variant="ghost" :disabled="disabled" @click="show('views', $event)">
        {{ activeView?.label ?? labels.all }}<IconChevronDown :size="14" aria-hidden="true" />
      </Button>
      <div v-if="!fieldLayout" class="palm-ui-data-filters__conditions">
        <FilterChips :rules="visibleChips" :total="model.rules.length" :combinator="model.combinator" :labels="labels" :size="size"
          :active-id="open ? chipOpener : undefined" :controls-id="popupId"
          :disabled="disabled" :allow-or="allowOr" :fields="fields" :describe="describe" :parts="ruleParts"
          @edit="editChip" @remove="remove" @toggle="toggleCombinator" @more="show('panel', $event)" />
        <Button ref="trigger" class="palm-ui-data-filters__add" :size="size" variant="outline" :disabled="disabled || !availableFields.length"
          :aria-expanded="triggerExpanded" :aria-controls="triggerExpanded ? popupId : undefined" @click="add">
          <IconPlus :size="14" aria-hidden="true" />{{ labels.add }}
        </Button>
        <Button v-if="count" class="palm-ui-data-filters__reset" :size="size" variant="ghost" :disabled="disabled" @click="clear">{{ labels.clear }}</Button>
      </div>
      <Button v-else ref="trigger" class="palm-ui-data-filters__trigger" :size="size" variant="outline"
        :disabled="disabled || (!availableFields.length && !count)" :aria-label="labels.filters"
        :aria-expanded="triggerExpanded" :aria-controls="triggerExpanded ? popupId : undefined" @click="show('facet', $event)">
        <IconFilter :size="18" aria-hidden="true" />
        <span v-if="count" class="palm-ui-data-filters__badge" aria-hidden="true">{{ count }}</span>
      </Button>
      <span v-if="resultCount != null || loading" class="palm-ui-data-filters__count" role="status">
        <Spinner v-if="loading" :label="labels.loading" size="sm" aria-hidden="true" />
        {{ loading ? labels.loading : labels.results(resultCount ?? 0) }}
      </span>
    </div>
    <div v-if="fieldLayout && count" class="palm-ui-data-filters__active">
      <div class="palm-ui-data-filters__active-heading">
        <span>{{ labels.active }}</span>
        <Button class="palm-ui-data-filters__reset" :size="size" variant="ghost" :disabled="disabled" @click="clear">{{ labels.clear }}</Button>
      </div>
      <div class="palm-ui-data-filters__tags">
        <FilterChips :rules="visibleChips" :total="model.rules.length" :combinator="model.combinator" :labels="labels" :size="size"
          :active-id="open ? chipOpener : undefined" :controls-id="popupId"
          :disabled="disabled" :allow-or="allowOr" facets :fields="fields" :describe="describe" :parts="ruleParts"
          @edit="editChip" @remove="remove" @more="show('panel', $event)" />
      </div>
    </div>
    <FilterSurface ref="surface" v-model="open" :id="popupId" :opener="actionOpener"
      :title="surfaceTitle" :icon="step === 'rule' ? field?.icon : undefined" :close-label="labels.close" :size="size"
      :revision="`${mode}-${step}-${createGroup}-${editing?.id ?? ''}`" :wide="mode === 'panel' && step === 'group'" :tone="tone" :responsive="responsive"
      @restore-focus="recoverFocus">
      <template v-if="step === 'rule' && editing && field" #operator>
        <FilterOperatorMenu :rule="editing" :field="field" :operators="operators" :label="labels.operator" @update="updateOperator" />
      </template>
      <div v-if="mode === 'views'" class="palm-ui-data-filters__field-list">
        <button type="button" @click="selectView(null)">{{ labels.all }}<IconCheck v-if="!count" :size="16" aria-hidden="true" /></button>
        <button v-for="view in views" :key="view.id" type="button" @click="selectView(view)">{{ view.label }}<IconCheck v-if="activeView?.id === view.id" :size="16" aria-hidden="true" /></button>
      </div>
      <template v-else-if="step === 'field'">
        <Input v-if="mode !== 'facet' || availableFields.length > 6" v-model="query" type="search"
          :aria-label="labels.searchFields" :placeholder="labels.searchFields" autocomplete="off" :size="size" />
        <ul class="palm-ui-data-filters__field-list">
          <li v-for="item in filteredFields" :key="item.id">
            <button type="button" @click="chooseField(item)">
              <component :is="item.icon" v-if="item.icon" :size="16" aria-hidden="true" />
              <span>{{ item.label }}</span>
              <IconChevronRight :size="15" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p v-if="!filteredFields.length" class="palm-ui-data-filters__muted">{{ labels.noFields }}</p>
      </template>
      <div v-else-if="step === 'rule' && editing && field" class="palm-ui-data-filters__rule-controls" @keydown.enter="submitRule">
        <FilterFacetOptions v-if="facetOptionsField" :key="editor.revision" :revision="editor.revision" :rule="editing" :field="facetOptionsField"
          :labels="labels" :size="size" :locale="locale" :disabled="disabled"
          :activate-selected="instantChoiceChip" @update="updateChoice" />
        <FilterRuleEditor v-else ref="ruleEditor" :key="editor.revision" :revision="editor.revision" :rule="editing" :field="field" :labels="labels" :size="size"
          :locale="locale" :disabled="disabled" :date-selection="dateSelection"
          @update="updateEditing" @date-selection="updateDateSelection" @cancel="surface?.close()">
          <template v-if="slots.value" #value="scope"><slot name="value" v-bind="scope" /></template>
        </FilterRuleEditor>
        <p v-if="!valid && !ruleEditor?.hasInvalidNumericDraft && editing.value !== null && !facetOptionsField && (editing.operator !== 'between' || slots.value)"
          class="palm-ui-data-filters__muted" role="status">{{ labels.invalid }}</p>
      </div>
      <p v-else-if="step === 'review'" class="palm-ui-data-filters__muted" tabindex="-1" data-filter-step>{{ labels.pendingChanges }}</p>
      <FilterGroupRows v-else :group="draft" :labels="labels" :size="size" :allow-or="allowOr" :allow-groups="allowGroups"
        :can-add="!!availableFields.length" :describe="describe" @combinator="setCombinator" @add="startField"
        @add-group="startField(undefined, true)" @edit="edit" @remove="remove" />
      <template v-if="mode !== 'views' && !instantChoiceChip" #footer>
        <Button v-if="(step === 'rule' && !(mode === 'quick' && chipOpener)) || (step === 'field' && (mode === 'panel' || (mode === 'quick' && createGroup)))" :size="size" variant="ghost"
          @click="back"><IconChevronLeft :size="16" aria-hidden="true" />{{ labels.back }}</Button>
        <Button v-else-if="step === 'field' && mode === 'quick' && allowGroups" :size="size" variant="ghost" @click="startGroup">
          <IconPlus :size="16" aria-hidden="true" />{{ labels.addGroup }}
        </Button>
        <Button v-else-if="step === 'group' || (step === 'field' && mode === 'facet')" :size="size" variant="ghost"
          :disabled="!draft.rules.length" @click="clear">{{ labels.clear }}</Button>
        <span class="palm-ui-data-filters__spacer" />
        <Button v-if="step === 'review' || mode === 'panel' || (step === 'rule' && mode !== 'facet')" :size="size" variant="secondary"
          @click="surface?.close()">{{ step === 'group' && applyMode === 'instant' ? labels.close : labels.cancel }}</Button>
        <Button v-if="step === 'rule' && editing" :size="size" :disabled="!valid"
          @click="commitRule">{{ mode !== 'panel' && applyMode === 'apply' ? labels.apply : labels.done }}</Button>
        <Button v-else-if="(step === 'review' || step === 'group') && applyMode === 'apply'" :size="size"
          :disabled="!changed" @click="apply">{{ labels.apply }}</Button>
      </template>
    </FilterSurface>
  </div>
</template>

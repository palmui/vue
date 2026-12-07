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
import { findFilterNode, nextFilterId, saveFilterRule, updateFilterNode } from '@palmui/filters'
import { defaultFilterLabels, defaultFilterOperatorLabels } from '@palmui/filters'
import { emptyFilter, filterOperators, isFilterRuleValid, serializeFilter, filterRuleCount, filterFieldIds, createFilterPresentation, filterLocale } from '@palmui/filters'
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
const popupId = `palm-ui-data-filters-${useId()}`
const actionOpener = shallowRef<HTMLElement | null>(null)
const chipOpener = shallowRef<string>()
const open = shallowRef(false)
const draft = shallowRef<FilterExpression>(emptyFilter())
const mode = shallowRef<'quick' | 'panel' | 'facet' | 'views'>('panel')
const step = shallowRef<'group' | 'field' | 'rule' | 'review'>('group')
const editing = shallowRef<FilterRule>()
const targetGroup = shallowRef<string>()
const createGroup = shallowRef(false)
const query = shallowRef('')
const fieldLayout = computed(() => props.variant === 'fields')
const visibleChips = computed(() => {
  const limit = Math.floor(props.maxChips ?? 0)
  return limit > 0 ? model.value.rules.slice(0, limit) : model.value.rules
})
const field = computed(() => editing.value ? fields.value.get(editing.value.field) : undefined)
const surfaceTitle = computed(() => {
  if (mode.value === 'views') return labels.value.views
  if (step.value === 'field') return createGroup.value ? labels.value.addGroup : labels.value.chooseField
  if (step.value === 'rule' && field.value) return field.value.label
  if (step.value === 'review') return labels.value.apply
  return labels.value.advanced
})
const triggerExpanded = computed(() => open.value && actionOpener.value === trigger.value?.button)
const valid = computed(() => !!editing.value && isFilterRuleValid(editing.value, field.value))
const facetOptionsField = computed(() => {
  const item = field.value
  const operator = editing.value?.operator
  if (slots.value || !item || operator === 'empty' || operator === 'notEmpty') return undefined
  if (item.type === 'boolean') return item
  if ((item.type === 'select' || item.type === 'multi-select') && !item.loadOptions && !item.searchOptions) return item
})
const instantChoiceChip = computed(() => mode.value === 'quick' && !!chipOpener.value && props.applyMode === 'instant' &&
  !slots.value && field.value?.type === 'select' && !field.value.loadOptions && !field.value.searchOptions)
const availableFields = computed(() => [...fields.value.values()].filter(item => filterOperators(item).length))
const filteredFields = computed(() => {
  const match = query.value.trim().toLocaleLowerCase(locale.value)
  return availableFields.value.filter(item => `${item.label} ${item.id}`.toLocaleLowerCase(locale.value).includes(match))
})
const activeView = computed(() => props.views?.find(view => serializeFilter(view.filter) === serializeFilter(model.value)))
const count = computed(() => filterRuleCount(model.value))
const activeFields = computed(() => filterFieldIds(draft.value))
const changed = computed(() => serializeFilter(draft.value) !== serializeFilter(model.value))
const presentation = computed(() => createFilterPresentation({ fields: fields.value, locale: locale.value, labels: labels.value, operatorLabels: operators.value }))
const ruleParts = (rule: FilterRule) => presentation.value.ruleParts(rule)
const describe = (node: FilterNode) => presentation.value.describe(node)
function publish(next: FilterExpression) {
  if (serializeFilter(model.value) === serializeFilter(next)) return
  model.value = next
  emit('apply', next)
}
function updateDraft(next: FilterExpression) {
  draft.value = next
  if (props.applyMode === 'instant') publish(next)
}
function setCombinator(id: string | undefined, combinator: FilterCombinator) {
  if (combinator === 'or' && !props.allowOr) return
  updateDraft(id ? updateFilterNode(draft.value, id, node => node.kind === 'group' ? { ...node, combinator } : node)
    : { ...draft.value, combinator })
}
function remove(id: string, event?: MouseEvent) {
  if (!open.value && event && props.applyMode === 'apply' && !showReview(event)) return
  if (open.value) {
    updateDraft(updateFilterNode(draft.value, id, () => null))
    void nextTick(() => surface.value?.focusStep())
  }
  else {
    publish(updateFilterNode(model.value, id, () => null))
    void nextTick(() => trigger.value?.focus({ preventScroll: true }))
  }
}
function clear(event?: MouseEvent) {
  if (!open.value && event && props.applyMode === 'apply' && !showReview(event)) return
  if (open.value) {
    updateDraft(emptyFilter())
    if (mode.value === 'facet') {
      if (props.applyMode === 'instant') surface.value?.close()
      else step.value = 'review'
    } else void nextTick(() => surface.value?.focusStep())
  } else {
    publish(emptyFilter())
    void nextTick(() => trigger.value?.focus({ preventScroll: true }))
  }
}

function show(next: typeof mode.value, event: MouseEvent) {
  if (props.disabled) return false
  const element = event.currentTarget as HTMLElement
  if (open.value && actionOpener.value === element) { surface.value?.close(); return false }
  actionOpener.value = element
  chipOpener.value = undefined
  draft.value = model.value
  mode.value = next
  step.value = next === 'facet' ? 'field' : 'group'
  editing.value = undefined
  targetGroup.value = undefined
  createGroup.value = false
  query.value = ''
  open.value = true
  return true
}
function showReview(event: MouseEvent) {
  if (!show(fieldLayout.value ? 'facet' : 'panel', event)) return false
  if (fieldLayout.value) step.value = 'review'
  return true
}
function startField(groupId?: string | undefined, newGroup = false) {
  targetGroup.value = groupId
  createGroup.value = newGroup
  editing.value = undefined
  query.value = ''
  step.value = 'field'
}
function add(event: MouseEvent) { if (show('quick', event)) startField() }
function chooseField(field: FilterField) {
  const allowed = filterOperators(field)
  const operator = mode.value === 'facet' && field.type === 'select' && allowed.includes('eq') ? 'eq'
    : mode.value === 'facet' && field.type === 'multi-select' ? allowed.find(value => value === 'anyOf' || value === 'allOf') ?? allowed[0]
    : allowed[0]
  if (!operator) return
  if (mode.value === 'facet') {
    const existing = draft.value.rules.find((node): node is FilterRule => node.kind === 'rule' && node.field === field.id)
    if (existing) { edit(existing); return }
    if (activeFields.value.has(field.id)) {
      mode.value = 'panel'
      step.value = 'group'
      return
    }
  }
  editing.value = { kind: 'rule', id: nextFilterId(draft.value), field: field.id, operator, value: null }
  step.value = 'rule'
}
function edit(rule: FilterRule) {
  editing.value = rule
  targetGroup.value = undefined
  createGroup.value = false
  step.value = 'rule'
}
function editChip(node: FilterNode, event: MouseEvent) {
  if (!show(node.kind === 'group' ? 'panel' : fieldLayout.value ? 'facet' : 'quick', event)) return
  chipOpener.value = node.id
  if (node.kind === 'rule') edit(node)
}
function updateOperator(rule: FilterRule) {
  editing.value = rule
  if (instantChoiceChip.value && (rule.operator === 'empty' || rule.operator === 'notEmpty')) commitRule()
}
function updateChoice(rule: FilterRule) {
  editing.value = rule
  if (instantChoiceChip.value) commitRule()
}
function commitRule() {
  if (props.disabled || !open.value) return
  const rule = editing.value
  if (!rule || !valid.value) return
  const newGroup = createGroup.value ? props.allowOr ? 'or' : 'and' : undefined
  const next = saveFilterRule(draft.value, rule, targetGroup.value, newGroup)
  if (mode.value !== 'panel') {
    publish(next)
    surface.value?.close()
    return
  }
  updateDraft(next)
  step.value = 'group'
  editing.value = undefined
}
function back() {
  const editingExisting = editing.value && findFilterNode(draft.value, editing.value.id)
  if (mode.value === 'quick' && editingExisting) {
    surface.value?.close()
    return
  }
  if (mode.value === 'quick' && step.value === 'field') {
    startField()
    return
  }
  step.value = mode.value === 'facet' || (step.value === 'rule' && !editingExisting) ? 'field' : 'group'
  editing.value = undefined
}
function startGroup() {
  if (!props.allowGroups) return
  startField(undefined, true)
}
function toggleCombinator(event: MouseEvent) {
  const combinator = model.value.combinator === 'and' ? 'or' : 'and'
  if (props.applyMode === 'apply') {
    if (show('panel', event)) setCombinator(undefined, combinator)
  } else publish({ ...model.value, combinator })
}
function apply() { publish(draft.value); surface.value?.close() }
async function recoverFocus() {
  await nextTick()
  if (open.value) return
  const opener = actionOpener.value
  if (opener?.isConnected) {
    opener.focus({ preventScroll: true })
    if (opener.ownerDocument.activeElement === opener) return
  }
  trigger.value?.focus({ preventScroll: true })
}
function selectView(view: FilterView | null) { publish(view?.filter ?? emptyFilter()); emit('select-view', view); surface.value?.close() }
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
watch(model, next => {
  if (!open.value) return
  if (serializeFilter(next) !== serializeFilter(draft.value)) {
    draft.value = next
    open.value = false
  }
})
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
        <FilterFacetOptions v-if="facetOptionsField" :key="editing.id" :rule="editing" :field="facetOptionsField"
          :labels="labels" :size="size" :locale="locale" :disabled="disabled"
          :activate-selected="instantChoiceChip" @update="updateChoice" />
        <FilterRuleEditor v-else :rule="editing" :field="field" :labels="labels" :size="size"
          :locale="locale" :disabled="disabled" @update="editing = $event" @cancel="surface?.close()">
          <template v-if="slots.value" #value="scope"><slot name="value" v-bind="scope" /></template>
        </FilterRuleEditor>
        <p v-if="!valid && editing.value !== null && !facetOptionsField && (editing.operator !== 'between' || slots.value)"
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

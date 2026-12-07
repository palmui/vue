<script setup lang="ts">
import { IconX } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import type { FieldSize } from '@palmui/vue-forms'
import type { DataFiltersLabels, FilterCombinator, FilterField, FilterNode, FilterRule } from './types.js'

const { rules, total, combinator, labels, size, disabled, allowOr, facets, fields, describe, parts, activeId, controlsId } = defineProps<{
  rules: readonly FilterNode[]; total: number; combinator: FilterCombinator; labels: DataFiltersLabels; size: FieldSize;
  disabled?: boolean | undefined; allowOr: boolean; facets?: boolean | undefined; fields: ReadonlyMap<string, FilterField>;
  activeId?: string | undefined; controlsId: string;
  describe: (node: FilterNode) => string;
  parts: (rule: FilterRule) => { field: string; operator: string; values: string[] };
}>()
const emit = defineEmits<{ edit: [node: FilterNode, event: MouseEvent]; remove: [id: string, event: MouseEvent]; toggle: [event: MouseEvent]; more: [event: MouseEvent] }>()

function edit(node: FilterNode, event: MouseEvent) {
  const button = event.currentTarget as HTMLButtonElement
  const chip = button.parentElement
  const view = button.ownerDocument.defaultView
  if (chip && view && typeof chip.animate === 'function' && !view.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const style = view.getComputedStyle(chip)
    const time = style.getPropertyValue('--palm-motion-duration-normal').trim()
    const duration = Number.parseFloat(time) * (time.endsWith('ms') ? 1 : 1000)
    if (Number.isFinite(duration) && duration > 0) {
      const id = 'palm-ui-data-filter-chip-bounce'
      for (const animation of chip.getAnimations()) if (animation.id === id) animation.cancel()
      const easing = style.getPropertyValue('--palm-motion-easing-standard').trim() || 'ease-out'
      const bounce = chip.animate([
        { scale: '.976', easing },
        { scale: '1.018', offset: .56, easing },
        { scale: '1' },
      ], { duration })
      bounce.id = id
    }
  }
  emit('edit', node, event)
}
</script>

<template>
  <template v-for="(node, index) in rules" :key="node.id">
    <template v-if="index && (!facets || combinator === 'or')">
      <button v-if="!facets && allowOr" type="button" class="palm-ui-data-filters__combinator" :disabled="disabled"
        :aria-label="`${labels.group} ${labels[combinator]}`" @click="emit('toggle', $event)">{{ labels[combinator] }}</button>
      <span v-else class="palm-ui-data-filters__combinator">{{ labels[combinator] }}</span>
    </template>
    <div class="palm-ui-data-filters__chip-anchor">
      <div class="palm-ui-data-filters__chip">
        <button type="button" class="palm-ui-data-filters__chip-edit" :title="describe(node)" :aria-label="`${labels.edit} ${describe(node)}`" :disabled="disabled"
          :aria-expanded="activeId === node.id" :aria-controls="activeId === node.id ? controlsId : undefined" @click="edit(node, $event)">
          <component :is="fields.get(node.field)?.icon" v-if="!facets && node.kind === 'rule' && fields.get(node.field)?.icon" :size="15" aria-hidden="true" />
          <template v-if="facets && node.kind === 'rule' && node.operator !== 'between' && parts(node).values.length > 1">
            {{ parts(node).field }} {{ parts(node).operator }} {{ parts(node).values[0] }} <span class="palm-ui-data-filters__badge">+{{ parts(node).values.length - 1 }}</span>
          </template>
          <template v-else-if="!facets && node.kind === 'rule'"><span class="palm-ui-data-filters__muted">{{ parts(node).field }}</span> {{ parts(node).operator }} <span class="palm-ui-data-filters__chip-value">{{ parts(node).values.join(node.operator === 'between' ? ' – ' : ', ') }}</span></template>
          <template v-else>{{ describe(node) }}</template>
        </button>
        <button type="button" class="palm-ui-data-filters__remove" :aria-label="`${labels.remove} ${describe(node)}`" :disabled="disabled" @click="emit('remove', node.id, $event)"><IconX :size="14" aria-hidden="true" /></button>
      </div>
    </div>
  </template>
  <Button v-if="total > rules.length" :size="size" variant="secondary" :disabled="disabled" :aria-label="`${labels.filters} +${total - rules.length}`"
    @click="emit('more', $event)">+{{ total - rules.length }}</Button>
</template>

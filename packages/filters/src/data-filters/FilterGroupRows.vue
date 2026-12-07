<script setup lang="ts">
import { IconPlus, IconX } from '@tabler/icons-vue'
import { Button } from '@palmui/vue-primitives'
import { IconButton } from '@palmui/vue-primitives'
import type { FieldSize } from '@palmui/vue-forms'
import type { DataFiltersLabels, FilterCombinator, FilterExpression, FilterNode, FilterRule } from './types.js'

const { group, groupId, allowOr, allowGroups, canAdd, labels, size, describe } = defineProps<{
  group: FilterExpression; groupId?: string | undefined; allowOr: boolean; allowGroups: boolean;
  canAdd: boolean; labels: DataFiltersLabels; size: FieldSize; describe: (node: FilterNode) => string;
}>()
const emit = defineEmits<{
  combinator: [id: string | undefined, value: FilterCombinator]; add: [id: string | undefined]; addGroup: [];
  edit: [rule: FilterRule]; remove: [id: string];
}>()
</script>

<template>
  <div class="palm-ui-data-filters__group" :data-nested="!!groupId || undefined">
    <div class="palm-ui-data-filters__group-header">
      <span v-if="groupId">{{ labels.group }}</span>
      <div v-if="(group.rules.length > 1 && allowOr) || group.combinator === 'or'" class="palm-ui-data-filters__join" role="group" :aria-label="labels.group">
        <Button v-for="option in (['and', 'or'] as const)" :key="option" :size="size" :variant="group.combinator === option ? 'secondary' : 'ghost'"
          :aria-pressed="group.combinator === option" :disabled="option === 'or' && !allowOr" @click="emit('combinator', groupId, option)">{{ labels[option] }}</Button>
      </div>
      <IconButton v-if="groupId" :label="`${labels.remove} ${labels.group}`" :size="size" class="palm-ui-data-filters__group-remove" @click="emit('remove', groupId)">
        <IconX :size="16" />
      </IconButton>
    </div>
    <p v-if="!group.rules.length" class="palm-ui-data-filters__muted">{{ labels.empty }}</p>
    <ul v-else class="palm-ui-data-filters__rows">
      <li v-for="node in group.rules" :key="node.id">
        <FilterGroupRows v-if="node.kind === 'group'" :group="node" :group-id="node.id" :allow-or="allowOr" :allow-groups="false" :can-add="canAdd"
          :labels="labels" :size="size" :describe="describe" @combinator="(id, value) => emit('combinator', id, value)" @add="emit('add', $event)"
          @edit="emit('edit', $event)" @remove="emit('remove', $event)" />
        <div v-else class="palm-ui-data-filters__row">
          <button type="button" class="palm-ui-data-filters__row-edit" :aria-label="`${labels.edit} ${describe(node)}`" @click="emit('edit', node)">{{ describe(node) }}</button>
          <IconButton :label="`${labels.remove} ${describe(node)}`" :size="size" @click="emit('remove', node.id)"><IconX :size="16" /></IconButton>
        </div>
      </li>
    </ul>
    <div class="palm-ui-data-filters__actions">
      <Button :size="size" variant="outline" :disabled="!canAdd" @click="emit('add', groupId)"><IconPlus :size="16" aria-hidden="true" />{{ labels.add }}</Button>
      <Button v-if="allowGroups && !groupId" :size="size" variant="ghost" :disabled="!canAdd" @click="emit('addGroup')">{{ labels.addGroup }}</Button>
    </div>
  </div>
</template>

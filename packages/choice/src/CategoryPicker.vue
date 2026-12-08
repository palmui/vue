<script setup lang="ts">
import { onMounted, onScopeDispose, useId, useTemplateRef } from 'vue'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-vue'
import ChoiceChips from './ChoiceChips.vue'
import { IconButton } from '@palmui/vue-primitives'
import { mountCategoryPickerScroll, type CategoryPickerScrollBinding } from '@palmui/choice'
import type { CategoryPickerProps } from './category-picker.types.js'
import type { ChoiceChipValue, ChoiceChipsValue } from './choice-chips.types.js'

const { options, label, disabled = false, scrollLabels } = defineProps<CategoryPickerProps>()
const model = defineModel<ChoiceChipValue | null>({ default: null })
const viewport = useTemplateRef<HTMLDivElement>('viewport')
const track = useTemplateRef<HTMLDivElement>('track')
const previous = useTemplateRef<InstanceType<typeof IconButton>>('previous')
const next = useTemplateRef<InstanceType<typeof IconButton>>('next')
const viewportId = useId()

function select(value: ChoiceChipsValue) {
  if (typeof value === 'string' || typeof value === 'number') model.value = value
}

let binding: CategoryPickerScrollBinding | undefined
onMounted(() => {
  const host = viewport.value, content = track.value
  const left = previous.value?.button, right = next.value?.button
  if (host && content && left && right) binding = mountCategoryPickerScroll(host, content, left, right)
})
onScopeDispose(() => binding?.destroy())
</script>

<template>
  <div class="palm-ui-category-picker">
    <div hidden class="palm-ui-category-picker__edge palm-ui-category-picker__edge--left">
      <IconButton ref="previous" size="sm" variant="secondary" class="palm-ui-category-picker__arrow"
        :label="scrollLabels?.left ?? 'Scroll left'" :aria-controls="viewportId">
        <IconChevronLeft :size="18" />
      </IconButton>
    </div>
    <div :id="viewportId" ref="viewport" class="palm-ui-category-picker__viewport" tabindex="-1">
      <div ref="track" class="palm-ui-category-picker__track">
        <ChoiceChips :model-value="model" :options="options" :label="label" :disabled="disabled"
          mode="single" :animate="false" @update:model-value="select" />
      </div>
    </div>
    <div hidden class="palm-ui-category-picker__edge palm-ui-category-picker__edge--right">
      <IconButton ref="next" size="sm" variant="secondary" class="palm-ui-category-picker__arrow"
        :label="scrollLabels?.right ?? 'Scroll right'" :aria-controls="viewportId">
        <IconChevronRight :size="18" />
      </IconButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, useId, type Component } from 'vue'
import type { SelectIcon } from './types.js'

const { label, icon } = defineProps<{
  label?: string | undefined
  icon?: SelectIcon | undefined
}>()
defineSlots<{
  default(): unknown
  label(props: { label: string; icon?: SelectIcon | undefined }): unknown
}>()
const labelId = `select-group-${useId()}`

const iconIsComponent = computed(() => {
  return icon !== undefined && icon !== null && typeof icon !== 'string'
})
</script>

<template>
  <li class="palm-ui-selectbox-option-section" role="presentation">
    <ul class="palm-ui-selectbox-option-group" :role="label === undefined ? 'presentation' : 'group'" :aria-labelledby="label === undefined ? undefined : labelId">
      <li v-if="label !== undefined" :id="labelId" class="palm-ui-selectbox-group-label" role="presentation">
        <slot name="label" :label="label" :icon="icon">
          <span v-if="icon" class="group-icon">
            <component v-if="iconIsComponent" :is="icon as Component" :size="16" />
            <!-- v-html is safe: icon content is developer-provided, not user input -->
            <!-- eslint-disable-next-line vue/no-v-html -->
            <span v-else class="group-icon-svg" v-html="icon" />
          </span>
          <span>{{ label }}</span>
        </slot>
      </li>
      <slot />
    </ul>
  </li>
</template>

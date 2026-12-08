<script setup lang="ts">
import { computed } from 'vue'
import { passwordStrengthPresentation } from '@palmui/forms'
import type { PasswordInputProps, PasswordStrengthState, PasswordStrengthVariant } from './types.js'
const props = withDefaults(defineProps<{ id: string; state: PasswordStrengthState; label: string; labels?: PasswordInputProps['strengthLabels']; variant?: PasswordStrengthVariant | undefined }>(), { variant: 'segments' })
const presentation = computed(() => passwordStrengthPresentation(props.state, props.labels))
const text = computed(() => presentation.value.text)
const level = computed(() => presentation.value.level)
</script>
<template>
  <div class="palm-ui-password-strength" :data-score="state.score ?? undefined" :data-status="state.status" :data-variant="props.variant">
    <div :role="state.score !== null ? 'meter' : undefined" :aria-label="state.score !== null ? label : undefined" :aria-valuemin="state.score !== null ? 0 : undefined" :aria-valuemax="state.score !== null ? 4 : undefined" :aria-valuenow="state.score ?? undefined" :aria-valuetext="state.score !== null ? text : undefined" :aria-busy="state.status === 'pending' || undefined" :class="props.variant === 'progress' ? 'palm-ui-password-strength__progress' : 'palm-ui-password-strength__bars'">
      <span v-if="props.variant === 'progress'" class="palm-ui-password-strength__fill" :style="{ transform: `scaleX(${level / 4})` }" aria-hidden="true" />
      <template v-else><span v-for="index in 4" :key="index" :data-filled="index <= level || undefined" aria-hidden="true" /></template>
    </div>
    <span :id="id" class="palm-ui-password-strength__description" aria-live="polite" aria-atomic="true"><slot :state="state" :label="text"><span>{{ label }}</span><span class="palm-ui-password-strength__value">{{ text }}</span></slot></span>
  </div>
</template>

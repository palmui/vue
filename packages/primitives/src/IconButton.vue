<script setup lang="ts">
import { useAttrs, useTemplateRef } from 'vue'
import Button from './Button.vue'
import type { IconButtonProps, ButtonSlotContext } from './button.types.js'
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<IconButtonProps>(), { variant: 'ghost' })
defineSlots<{ default(props: ButtonSlotContext): unknown }>()
const attrs = useAttrs(), control = useTemplateRef<InstanceType<typeof Button>>('control')
defineExpose({ get button() { return control.value?.button ?? null }, focus: (options?: FocusOptions) => control.value?.focus(options), blur: () => control.value?.blur() })
</script>
<template>
  <Button ref="control" v-bind="attrs" class="palm-ui-button--icon" :variant="props.variant" :size="props.size" :tone="props.tone" :effect="props.effect" :loading="props.loading" :disabled="props.disabled" :aria-disabled="props.ariaDisabled" :type="props.type" :aria-label="props.label"><template #default="scope"><span class="palm-ui-button__icon" aria-hidden="true"><slot v-bind="scope" /></span></template></Button>
</template>

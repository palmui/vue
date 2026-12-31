<script setup lang="ts">
import { computed, useAttrs, useId, useTemplateRef, watch } from 'vue'
import { activeElementInTree } from '@palmui/core'
import { IconEye, IconEyeOff, IconLock } from '@tabler/icons-vue'
import Field from './Field.vue'
import Input from './Input.vue'
import PasswordStrength from './password-input/PasswordStrength.vue'
import { usePasswordStrength } from './password-input/usePasswordStrength.js'
import { useFormReset } from '@palmui/vue-core'
import type { InputAdornmentContext } from './input/types.js'
import type { PasswordInputProps, PasswordInputSlotContext, PasswordStrengthState } from './password-input/types.js'

defineOptions({ inheritAttrs: false })
const model = defineModel<string>({ default: '' })
const visible = defineModel<boolean>('visible', { default: false })
const props = withDefaults(defineProps<PasswordInputProps>(), { label: 'Пароль', autocomplete: 'current-password', appearance: 'filled', showIcon: true, showToggle: true, showStrength: true, strengthVariant: 'segments', strengthDebounce: 0, strengthLabel: 'Надёжность пароля', showPasswordLabel: 'Показать пароль', hidePasswordLabel: 'Скрыть пароль' })
const emit = defineEmits<{ input: [event: Event]; change: [event: Event]; focus: [event: FocusEvent]; blur: [event: FocusEvent]; 'strength-change': [state: PasswordStrengthState] }>()
defineSlots<{ leading?(props: PasswordInputSlotContext): unknown; trailing?(props: PasswordInputSlotContext): unknown; strength?(props: { state: PasswordStrengthState; label: string }): unknown }>()
const attrs = useAttrs(), control = useTemplateRef<InstanceType<typeof Input>>('control')
const native = computed(() => control.value?.input ?? null)
const strengthId = `palm-ui-password-${useId()}-strength`
const strength = usePasswordStrength(model, () => props)
watch(strength, state => emit('strength-change', { ...state }))
useFormReset(native, () => { visible.value = false }, () => props.form)
function inputAttrs() { return Object.fromEntries(Object.entries(attrs).filter(([key]) => !['class', 'style', 'type', 'value', 'defaultValue', 'id', 'aria-describedby', 'aria-invalid', 'mask', 'unmask'].includes(key))) }
function description(fieldDescription?: string) { return [attrs['aria-describedby'], fieldDescription, props.showStrength ? strengthId : undefined].filter(Boolean).join(' ') || undefined }
function toggleVisibility() { if (!props.disabled) visible.value = !visible.value }
function slotContext(scope: InputAdornmentContext): PasswordInputSlotContext { return { ...scope, visible: visible.value, toggleVisibility } }
function preserveInputFocus(event: PointerEvent) {
  const input = native.value
  if (input && activeElementInTree(input) === input) event.preventDefault()
}
defineExpose({ get input() { return native.value }, focus: (options?: FocusOptions) => control.value?.focus(options), blur: () => control.value?.blur(), select: () => control.value?.select() })
</script>
<template>
  <div class="palm-ui-password-input" :class="attrs.class" :style="attrs.style as string" :data-disabled="props.disabled || undefined" :dir="typeof attrs.dir === 'string' ? attrs.dir : undefined">
    <Field v-slot="field" :control-id="props.id" :label="props.label" :hint="props.hint" :error="props.error" :required="props.required" :appearance="props.appearance" :size="props.size" :variant="props.variant" :underline-origin="props.underlineOrigin" :value="model" :maxlength="props.maxlength" :counter="props.counter">
      <Input v-bind="inputAttrs()" :id="field.id" ref="control" v-model="model" :type="visible ? 'text' : 'password'" :name="props.name" :form="props.form" :size="props.size" :maxlength="props.maxlength" :placeholder="props.placeholder" :autocomplete="props.autocomplete" autocapitalize="none" :spellcheck="false" :required="props.required" :readonly="props.readonly" :disabled="props.disabled" :aria-describedby="description(field.describedBy)" :aria-invalid="props.error ? 'true' : attrs['aria-invalid'] as string | undefined" @input="emit('input', $event)" @change="emit('change', $event)" @focus="emit('focus', $event)" @blur="emit('blur', $event)">
        <template v-if="props.showIcon || $slots.leading" #leading="scope"><slot name="leading" v-bind="slotContext(scope)"><IconLock :size="16" aria-hidden="true" /></slot></template>
        <template v-if="props.showToggle || $slots.trailing" #trailing="scope"><slot name="trailing" v-bind="slotContext(scope)" /><button v-if="props.showToggle" type="button" class="palm-ui-input-action palm-ui-password-input__toggle" :aria-label="visible ? props.hidePasswordLabel : props.showPasswordLabel" :aria-controls="field.id" :aria-pressed="visible" :disabled="props.disabled" @pointerdown="preserveInputFocus" @click="toggleVisibility"><IconEyeOff v-if="visible" :size="16" aria-hidden="true" /><IconEye v-else :size="16" aria-hidden="true" /></button></template>
      </Input>
    </Field>
    <PasswordStrength v-if="props.showStrength" :id="strengthId" :state="strength" :variant="props.strengthVariant" :label="props.strengthLabel" :labels="props.strengthLabels"><template v-if="$slots.strength" #default="scope"><slot name="strength" v-bind="scope" /></template></PasswordStrength>
  </div>
</template>

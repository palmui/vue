<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Select } from '@palmui/vue-select'
import { phoneCountries } from '@palmui/forms/phone'
import { phoneFlag } from './flags.js'
import type { PhoneCountry, PhoneCountryDisplay, PhoneCountryOption } from './types.js'
import type { Appearance, FieldSize } from '../types.js'

const model = defineModel<PhoneCountry>({ required: true })
const { display = 'code', countries, locale = 'ru', names, label = 'Страна телефона', listLabel, disabled, error = false, appearance = 'filled', size } = defineProps<{
  display?: PhoneCountryDisplay | undefined
  countries?: readonly PhoneCountry[] | undefined
  locale?: string | undefined
  names?: Partial<Record<PhoneCountry, string>> | undefined
  label?: string | undefined
  listLabel?: string | undefined
  disabled?: boolean | undefined
  error?: boolean | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
}>()
defineSlots<{
  option(props: { country: PhoneCountryOption }): unknown
  selection(props: { country: PhoneCountryOption; display: PhoneCountryDisplay }): unknown
}>()
const entries = computed(() => phoneCountries(locale, countries, names))
const selected = computed(() => entries.value.find(option => option.code === model.value) ?? phoneCountries(locale, [model.value], names)[0]!)
const options = computed(() => entries.value.map(country => ({ ...country, value: country.code, label: `${country.name} ${country.callingCode}` })))
const animatePrefix = shallowRef(false)
watch([model, () => display], () => { animatePrefix.value = true })
function select(value: unknown): void { if (typeof value === 'string' && entries.value.some(country => country.code === value)) model.value = value as PhoneCountry }
</script>

<template>
  <div class="palm-ui-phone-input__country">
  <Select variant="typeahead" :virtual="options.length > 80" :model-value="model" :options="options" :nullable="false" :clearable="false"
    :appearance="appearance" :size="size" :disabled="disabled" :error="error" :aria-label="`${label}: ${selected.name} ${selected.callingCode}`"
    :list-aria-label="listLabel" @update:model-value="select">
    <template #selection>
      <slot name="selection" :country="selected" :display="display">
        <span :key="`${model}-${display}`" class="palm-ui-phone-input__country-value" :class="{ 'palm-ui-phone-input__country-value--animated': animatePrefix }">
          <span class="palm-ui-phone-input__country-display" aria-hidden="true"><img v-if="display === 'flag' && phoneFlag(model)" :src="phoneFlag(model)" :class="`fi-${model.toLowerCase()}`" alt="" /><template v-else>{{ model }}</template></span>
          <strong class="palm-ui-phone-input__calling-code">{{ selected.callingCode }}</strong>
        </span>
      </slot>
    </template>
    <template #option="{ option }">
      <slot name="option" :country="option.raw">
        <span class="palm-ui-phone-input__country-option"><span>{{ option.raw.name }}</span><span class="palm-ui-phone-input__option-code">{{ option.raw.callingCode }}</span></span>
      </slot>
    </template>
  </Select>
  </div>
</template>

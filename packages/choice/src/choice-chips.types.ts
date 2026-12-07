import type { Component } from 'vue'

export type ChoiceChipValue = string | number
export type ChoiceChipsValue = ChoiceChipValue | readonly ChoiceChipValue[] | null
export type ChoiceChipsMode = 'single' | 'multiple'
export type ChoiceChipsVariant = 'solid' | 'soft' | 'outline'

export interface ChoiceChipOption {
  value: ChoiceChipValue
  label: string
  icon?: Component | undefined
  disabled?: boolean | undefined
}

export interface ChoiceChipsProps {
  options: readonly ChoiceChipOption[]
  label: string
  mode?: ChoiceChipsMode | undefined
  variant?: ChoiceChipsVariant | undefined
  disabled?: boolean | undefined
  animate?: boolean | undefined
}

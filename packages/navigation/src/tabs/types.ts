import type { Component } from 'vue'
import type { FieldSize } from '@palmui/vue-forms'

export type TabsVariant = 'underline' | 'pill' | 'segmented' | 'segmented-flush'
export interface TabItem {
  value: string
  label: string
  disabled?: boolean | undefined
  icon?: Component | undefined
}
export interface TabsProps {
  items: readonly TabItem[]
  label: string
  variant?: TabsVariant | undefined
  size?: FieldSize | undefined
  fullWidth?: boolean | undefined
  animateContent?: boolean | undefined
}

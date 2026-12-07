import type { Appearance, FieldSize } from './types.js'

export interface InputGroupProps {
  controlId?: string | undefined
  label: string
  hint?: string | undefined
  error?: string | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  showDividers?: boolean | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
}

export interface InputGroupSlotContext {
  id: string
  describedBy?: string | undefined
  invalid: boolean
  required: boolean
  disabled: boolean
  readonly: boolean
}

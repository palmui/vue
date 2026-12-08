import type { ChoiceChipOption } from './choice-chips.types.js'

export interface CategoryPickerProps {
  options: readonly ChoiceChipOption[]
  label: string
  disabled?: boolean | undefined
  scrollLabels?: { left?: string | undefined; right?: string | undefined }
}

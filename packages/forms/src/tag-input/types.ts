import type { Appearance, FieldSize } from '../types.js'
import type { TagInputSuggestion, TagInputBackspace, TagInputLabels } from '@palmui/forms'
export { tagInputLabels } from '@palmui/forms'
export type { TagInputSuggestion, TagInputBackspace, TagInputLabels, TagInputRejectReason } from '@palmui/forms'

export interface TagInputProps {
  label?: string
  hint?: string
  error?: string
  placeholder?: string
  name?: string
  form?: string
  defaultValue?: readonly string[]
  suggestions?: readonly (string | TagInputSuggestion)[]
  delimiters?: readonly string[]
  max?: number
  validate?: (tag: string, tags: readonly string[]) => boolean | string
  transform?: (tag: string) => string
  appearance?: Appearance
  size?: FieldSize
  chipVariant?: 'solid' | 'outline'
  backspace?: TagInputBackspace
  editable?: boolean
  addOnBlur?: boolean
  addOnPaste?: boolean
  allowDuplicates?: boolean
  restrictToSuggestions?: boolean
  openOnFocus?: boolean
  clearable?: boolean
  disabled?: boolean
  readonly?: boolean
  required?: boolean
  labels?: Partial<TagInputLabels>
}

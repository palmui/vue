import type { Appearance, FieldSize } from '../types.js'
import type { TagInputSuggestion, TagInputBackspace, TagInputLabels } from '@palmui/forms'
export { tagInputLabels } from '@palmui/forms'
export type { TagInputSuggestion, TagInputBackspace, TagInputLabels, TagInputRejectReason } from '@palmui/forms'

export interface TagInputProps {
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  placeholder?: string | undefined
  name?: string | undefined
  form?: string | undefined
  defaultValue?: readonly string[] | undefined
  suggestions?: readonly (string | TagInputSuggestion)[] | undefined
  delimiters?: readonly string[] | undefined
  max?: number | undefined
  validate?: ((tag: string, tags: readonly string[]) => boolean | string) | undefined
  transform?: ((tag: string) => string) | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  chipVariant?: 'solid' | 'outline' | undefined
  backspace?: TagInputBackspace | undefined
  editable?: boolean | undefined
  addOnBlur?: boolean | undefined
  addOnPaste?: boolean | undefined
  allowDuplicates?: boolean | undefined
  restrictToSuggestions?: boolean | undefined
  openOnFocus?: boolean | undefined
  clearable?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  labels?: Partial<TagInputLabels> | undefined
}

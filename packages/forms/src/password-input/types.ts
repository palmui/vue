import type { Appearance, FieldSize, FieldVariant, UnderlineOrigin, FieldCounterMode } from '../types.js'
import type { InputAdornmentContext } from '../input/types.js'

import type { PasswordStrengthScore, PasswordStrengthState, PasswordStrengthContext, PasswordStrengthEstimator } from '@palmui/forms'
export type { PasswordStrengthScore, PasswordStrengthState, PasswordStrengthContext, PasswordStrengthEstimator } from '@palmui/forms'
export type PasswordStrengthVariant = 'segments' | 'progress'
export interface PasswordInputSlotContext extends InputAdornmentContext { visible: boolean; toggleVisibility(): void }
export interface PasswordInputProps {
  id?: string | undefined
  name?: string | undefined
  form?: string | undefined
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  placeholder?: string | undefined
  autocomplete?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  maxlength?: number | undefined
  counter?: FieldCounterMode | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  variant?: FieldVariant | undefined
  underlineOrigin?: UnderlineOrigin | undefined
  showIcon?: boolean | undefined
  showToggle?: boolean | undefined
  showStrength?: boolean | undefined
  strengthVariant?: PasswordStrengthVariant | undefined
  /** Optional debounce in milliseconds. Defaults to 0 for evaluation during input. */
  strengthDebounce?: number | undefined
  /** Optional local evaluator. Replaced/removed evaluations receive an aborted signal. */
  strengthEstimator?: PasswordStrengthEstimator | undefined
  /** Names, email or product words the default estimator should consider guessable. */
  userInputs?: readonly string[] | undefined
  strengthLabels?: Partial<Record<PasswordStrengthScore | Exclude<PasswordStrengthState['status'], 'ready'>, string>> | undefined
  strengthLabel?: string | undefined
  showPasswordLabel?: string | undefined
  hidePasswordLabel?: string | undefined
}

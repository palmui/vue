import type { Appearance, FieldSize } from '../types.js'
import type { OtpInputType } from '@palmui/forms/otp'
export type { OtpInputType } from '@palmui/forms/otp'
export type OtpInputStatus = 'idle' | 'success' | 'error'
export interface OtpInputProps {
  id?: string | undefined
  name?: string | undefined
  form?: string | undefined
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  length?: number | undefined
  type?: OtpInputType | undefined
  status?: OtpInputStatus | undefined
  /** Hide glyphs like a PIN/password; does not change the string model. */
  mask?: boolean | undefined
  autofocus?: boolean | undefined
  required?: boolean | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  /** {index} and {length} are substituted, indices start at 1. */
  slotLabel?: string | undefined
  successLabel?: string | undefined
  errorLabel?: string | undefined
}

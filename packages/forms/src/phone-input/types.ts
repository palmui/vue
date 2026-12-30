import type { CountryCode } from 'libphonenumber-js'
import type { PhoneCountry, PhoneCountryOption, PhoneInputState } from '@palmui/forms'
export type { PhoneCountry, PhoneCountryOption, PhoneInputState } from '@palmui/forms'
import type { Appearance, FieldSize } from '../types.js'

export type PhoneInputVariant = 'plain' | 'split' | 'combined'
export type PhoneCountryDisplay = 'code' | 'flag'
export interface PhoneInputProps {
  id?: string | undefined
  name?: string | undefined
  form?: string | undefined
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  variant?: PhoneInputVariant | undefined
  /** Include the dialing code in the number text. Defaults to true for plain, false otherwise. */
  showCallingCode?: boolean | undefined
  countryDisplay?: PhoneCountryDisplay | undefined
  countries?: readonly CountryCode[] | undefined
  locale?: string | undefined
  countryNames?: Partial<Record<CountryCode, string>> | undefined
  countryLabel?: string | undefined
  countryListLabel?: string | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
  /** Validate number length using the country metadata, without rejecting future allocations. */
  validate?: boolean | undefined
}

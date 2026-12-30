import type { Appearance, FieldSize } from '../types.js'

export type EmailInputVariant = 'plain' | 'combined'
export interface EmailInputState {
  value: string
  localPart: string
  domain: string
  isValid: boolean
}
export interface EmailInputProps {
  id?: string | undefined
  name?: string | undefined
  form?: string | undefined
  label?: string | undefined
  hint?: string | undefined
  error?: string | undefined
  variant?: EmailInputVariant | undefined
  /** Domain suggestions, with or without @. Never rewrites an existing address. */
  domains?: readonly string[] | undefined
  /** Offer preset completions after @ in plain mode. Defaults to true. */
  suggestDomains?: boolean | undefined
  /** Combined mode: align the local part toward the domain, or the field start. */
  localPartAlign?: 'start' | 'end' | undefined
  /** Initial domain for an empty composed input. Otherwise the first suggestion is used. */
  defaultDomain?: string | undefined
  domainLabel?: string | undefined
  domainListLabel?: string | undefined
  domainPlaceholder?: string | undefined
  /** Combined-mode description. The {domain} token is replaced with the current domain. */
  domainDescription?: string | undefined
  emptyDomainLabel?: string | undefined
  showIcon?: boolean | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  placeholder?: string | undefined
  disabled?: boolean | undefined
  readonly?: boolean | undefined
  required?: boolean | undefined
}

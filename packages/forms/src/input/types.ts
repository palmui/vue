/** Native input remains the state owner; adornments receive committed model state. */
export interface InputAdornmentContext {
  value: string
  disabled: boolean
  readonly: boolean
  invalid: boolean
  focus(options?: FocusOptions): void
}

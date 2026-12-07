export type StepperStyle = 'end' | 'split' | 'stacked' | 'none'
export type StepperAppearance = 'auto' | 'hover' | 'none'
export type StepperClass = string | Readonly<Record<string, boolean | null | undefined>> | readonly StepperClass[] | false | null | undefined
export interface StepperOptions {
  steppers?: StepperStyle | undefined
  step?: number | undefined
  largeStep?: number | undefined
  holdToRepeat?: boolean | undefined
  decrementLabel?: string | undefined
  incrementLabel?: string | undefined
}

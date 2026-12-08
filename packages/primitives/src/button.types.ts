import type { Tone } from './types.js'
export type ButtonSize = 'sm' | 'md' | 'lg'
export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'text'

export const underlineButtonEffects = ['underline-left', 'underline-right', 'underline-center'] as const
export const iconButtonEffects = [
  'none', 'scale-fill', 'inset-to-outline', 'fill-up', 'fill-down', 'fill-left', 'fill-right', 'fill-x', 'fill-y',
  'soft-shadow-lift', 'glow', 'border-draw', 'shadow-pulse', 'hard-shadow-lift', 'shadow-press', 'shadow-slide', 'ring-pulse',
] as const
export const buttonEffects = [...iconButtonEffects, 'radial-fill', ...underlineButtonEffects] as const
export type ButtonEffect = typeof buttonEffects[number]
export type IconButtonEffect = typeof iconButtonEffects[number]
export function isUnderlineButtonEffect(value: unknown): value is typeof underlineButtonEffects[number] {
  return underlineButtonEffects.some(effect => effect === value)
}
export interface ButtonProps {
  variant?: ButtonVariant | undefined
  size?: ButtonSize | undefined
  tone?: Tone | undefined
  effect?: ButtonEffect | undefined
  loading?: boolean | undefined
  disabled?: boolean | undefined
  ariaDisabled?: boolean | 'true' | 'false' | undefined
  type?: 'button' | 'submit' | 'reset' | undefined
}
export interface ButtonSlotContext { loading: boolean; disabled: boolean }
export interface IconButtonProps extends Omit<ButtonProps, 'effect'> { label: string; effect?: IconButtonEffect | undefined }

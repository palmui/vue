import type { Tone } from './types.js'

export const avatarSizes = ['sm', 'md', 'lg', 'xl'] as const
export const avatarShapes = ['circle', 'rounded'] as const
export const avatarGroupLayouts = ['stack', 'row'] as const

export type AvatarSize = typeof avatarSizes[number]
export type AvatarShape = typeof avatarShapes[number]
export type AvatarGroupLayout = typeof avatarGroupLayouts[number]

export interface AvatarProps {
  name?: string | undefined
  src?: string | null | undefined
  fallback?: string | undefined
  size?: AvatarSize | undefined
  shape?: AvatarShape | undefined
  tone?: Tone | undefined
}

export interface AvatarGroupItem extends Pick<AvatarProps, 'src' | 'fallback' | 'tone'> {
  id: string | number
  name: string
}

export interface AvatarGroupProps {
  items: readonly AvatarGroupItem[]
  label?: string | undefined
  size?: AvatarSize | undefined
  shape?: AvatarShape | undefined
  layout?: AvatarGroupLayout | undefined
  max?: number | undefined
  moreLabel?: ((count: number) => string) | undefined
}

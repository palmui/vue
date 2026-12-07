import type { Component } from 'vue'
import type { UnderlineOrigin } from '@palmui/vue-forms'

export type NavMenuIndicator = 'pill' | 'underline' | 'underline-reveal' | 'none'
export type NavMenuListStyle = 'plain' | 'icons' | 'cards' | 'bulleted' | 'numbered'
export interface NavMenuLink {
  kind?: 'link' | undefined
  value: string
  label: string
  href?: string | undefined
  icon?: Component | undefined
  description?: string | undefined
  badge?: string | undefined
  shortcut?: string | undefined
  external?: boolean | undefined
  disabled?: boolean | undefined
  selected?: boolean | undefined
  tone?: 'default' | 'danger' | undefined
  closeOnSelect?: boolean | undefined
}
export type NavMenuEntry = NavMenuLink | { kind: 'heading'; label: string } | { kind: 'separator' }
export interface NavMenuGroup { label?: string | undefined; description?: string | undefined; listStyle?: NavMenuListStyle | undefined; items: readonly NavMenuEntry[] }
export interface NavMenuPanel { layout?: 'list' | 'grid' | 'featured' | undefined; groups: readonly NavMenuGroup[]; featured?: NavMenuLink | undefined }
export interface NavMenuItem extends NavMenuLink { panel?: NavMenuPanel | undefined }
export interface NavMenuProps {
  items: readonly NavMenuItem[]
  label?: string | undefined
  indicator?: NavMenuIndicator | undefined
  underlineOrigin?: UnderlineOrigin | undefined
  viewport?: boolean | undefined
  size?: 'sm' | 'md' | undefined
  align?: 'start' | 'center' | 'end' | undefined
  mobileBreakpoint?: 'md' | 'lg' | number | undefined
  delayDuration?: number | undefined
  skipDelayDuration?: number | undefined
  modal?: boolean | undefined
  defaultOpen?: string | null | undefined
  defaultMobileOpen?: boolean | undefined
  currentPath?: string | undefined
  openLabel?: string | undefined
  closeLabel?: string | undefined
  mobileTitle?: string | undefined
}

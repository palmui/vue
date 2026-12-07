import type { Component } from 'vue'

export interface DropdownMenuItem {
  id: string
  label: string
  icon?: Component | undefined
  shortcut?: string | undefined
  disabled?: boolean | undefined
  danger?: boolean | undefined
  /** Provide for a radio option in a single-choice menu. */
  checked?: boolean | undefined
}

export interface DropdownMenuGroup {
  id: string
  label?: string | undefined
  items: readonly DropdownMenuItem[]
}

export interface DropdownMenuProps {
  groups: readonly DropdownMenuGroup[]
  groupsFor?: ((trigger: HTMLElement) => readonly DropdownMenuGroup[]) | undefined
  label?: string | undefined
  align?: 'start' | 'center' | 'end' | undefined
  trigger?: boolean | undefined
  activation?: 'click' | 'context' | undefined
  disabled?: boolean | undefined
}

export interface DropdownMenuControls {
  readonly menuId: string
  isOpenFor(trigger: HTMLElement): boolean
  open(trigger: HTMLElement, focus?: 'first' | 'last'): void
  openAt?(trigger: HTMLElement, point: { x: number; y: number }): boolean
  contextEnabled?(): boolean
  close(restoreFocus?: boolean): void
}

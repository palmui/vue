import type { PopupInitialFocus } from '@palmui/popover'
import type { AnchoredPlacement } from './useAnchoredPopover.js'

export type PopoverSide = AnchoredPlacement
export type PopoverAlign = 'start' | 'center' | 'end'

export interface PopoverProps {
  label?: string | undefined
  title?: string | undefined
  description?: string | undefined
  side?: PopoverSide | undefined
  align?: PopoverAlign | undefined
  initialFocus?: PopupInitialFocus | undefined
  defaultOpen?: boolean | undefined
  disabled?: boolean | undefined
  closeOnOutside?: boolean | undefined
  showClose?: boolean | undefined
  closeLabel?: string | undefined
}

export interface PopoverControls {
  show: () => void
  close: () => void
  toggle: () => void
}

export interface PopoverTriggerProps {
  id: string
  type: 'button'
  disabled: boolean
  'aria-haspopup': 'dialog'
  'aria-expanded': boolean
  'aria-controls'?: string | undefined
  onClick: (event: MouseEvent) => void
}

export interface PopoverTriggerSlot extends PopoverControls {
  open: boolean
  triggerProps: PopoverTriggerProps
}

export interface PopoverContentSlot {
  close: () => void
}

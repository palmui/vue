import type { Component } from 'vue';
import type { ModalCloseContext, ModalGuardContext, ModalRequestReason, ModalInitialFocus, DrawerSide, ModalService as HeadlessService, ModalEntry as HeadlessEntry, ModalHandle as HeadlessHandle } from '@palmui/modal';

export interface DialogProps {
  title?: string | undefined;
  description?: string | undefined;
  width?: string | undefined;
  compact?: boolean | undefined;
  closeOnBackdrop?: boolean | undefined;
  closeOnEsc?: boolean | undefined;
  persistent?: boolean | undefined;
  lockScroll?: boolean | undefined;
  focusTrap?: boolean | undefined;
  returnFocus?: boolean | undefined;
  initialFocus?: ModalInitialFocus | undefined;
  keepMounted?: boolean | undefined;
  closeLabel?: string | undefined;
  beforeClose?: ((context: ModalGuardContext) => boolean | void | PromiseLike<boolean | void>) | undefined;
}
export interface DrawerLayoutProps { side?: DrawerSide | undefined; size?: string | undefined }
export interface DialogSurfaceProps extends DialogProps, DrawerLayoutProps {}
export interface DrawerProps extends Omit<DialogProps, 'width'>, DrawerLayoutProps {}
export interface DialogEmits {
  open: [];
  'after-open': [];
  close: [context: ModalCloseContext];
  'after-close': [context: ModalCloseContext];
  'close-prevented': [context: ModalCloseContext];
  'close-error': [error: unknown];
}
export interface DialogSlots {
  default?(props: { close: () => Promise<boolean> }): unknown;
  header?(props: { close: () => Promise<boolean>; title?: string | undefined; titleId: string }): unknown;
  footer?(props: { close: () => Promise<boolean> }): unknown;
}
export interface ModalControls {
  open(): Promise<boolean>;
  close(): Promise<boolean>;
  requestClose(reason: ModalRequestReason): Promise<boolean>;
  toggle(): Promise<boolean>;
  focus(): void;
  readonly isOpen: boolean;
}
export interface ModalOptions extends DialogSurfaceProps {
  title: string;
  component?: Component | undefined;
  props?: Record<string, unknown> | undefined;
  content?: string | undefined;
  onCloseError?: ((error: unknown) => void) | undefined;
}
export type ModalService = HeadlessService<ModalOptions>;
export type ModalEntry = HeadlessEntry<ModalOptions>;
export type ModalHandle<Value = void> = HeadlessHandle<Value, ModalOptions>;
export interface ModalContentContext<Value = void> {
  close(value?: Value): Promise<boolean>;
  cancel(): Promise<boolean>;
}
export type { ModalCloseContext, ModalGuardContext, ModalCloseReason, ModalRequestReason, ModalInitialFocus, DrawerSide, ModalResult, ModalServiceConfig } from '@palmui/modal';

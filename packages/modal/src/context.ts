import { inject, type InjectionKey } from 'vue';
import { createModalService as createHeadlessModalService, type ModalServiceConfig } from '@palmui/modal';
import type { ModalOptions, ModalService, ModalContentContext } from './types.js';

export const modalServiceKey: InjectionKey<ModalService> = Symbol('Palm UI modal service');
export const modalContentKey: InjectionKey<ModalContentContext<unknown>> = Symbol('Palm UI modal content');
export function createModalService(config?: ModalServiceConfig): ModalService { return createHeadlessModalService<ModalOptions>(config); }
export function useModal(): ModalService {
  const service = inject(modalServiceKey);
  if (!service) throw new Error('useModal() requires an ancestor ModalProvider');
  return service;
}
export function useModalContext<Value = void>(): ModalContentContext<Value> {
  const context = inject(modalContentKey);
  if (!context) throw new Error('useModalContext() requires programmatically opened modal content');
  return context as ModalContentContext<Value>;
}

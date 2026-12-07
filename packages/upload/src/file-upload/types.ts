import type { Appearance, FieldSize } from '@palmui/vue-forms'
import type { FileUploadItem, FileUploadRejection, FileUploadTransport, FileUploadLabels } from '@palmui/upload'
export type { FileUploadStatus, FileUploadRejectReason, FileUploadRejection, FileUploadItem, FileUploadContext, FileUploadTransport, FileUploadLabels } from '@palmui/upload'

export interface FileUploadProps {
  modelValue?: readonly File[] | undefined
  defaultValue?: readonly File[] | undefined
  label?: string | undefined
  hint?: string | undefined
  accept?: string | undefined
  multiple?: boolean | undefined
  maxFiles?: number | undefined
  maxFileSize?: number | undefined
  upload?: FileUploadTransport | undefined
  autoUpload?: boolean | undefined
  concurrency?: number | undefined
  disabled?: boolean | undefined
  appearance?: Appearance | undefined
  size?: FieldSize | undefined
  locale?: string | undefined
  labels?: Partial<FileUploadLabels> | undefined
}

export type FileDropzoneProps = Omit<FileUploadProps, 'appearance' | 'size'>
export type ImageUploadProps = FileDropzoneProps

export interface FileUploadEvents {
  'update:modelValue': [files: readonly File[]]
  reject: [rejections: readonly FileUploadRejection[]]
  success: [file: File, response: unknown]
  error: [file: File, error: unknown]
}

export interface FileUploadSlots {
  'drop-icon'?(): unknown
  'file-icon'?(scope: { item: FileUploadItem }): unknown
  footer?(scope: { items: readonly FileUploadItem[]; canUpload: boolean; upload: () => void }): unknown
}

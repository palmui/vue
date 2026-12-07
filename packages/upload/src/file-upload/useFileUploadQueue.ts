import { computed, nextTick, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue'
import { useStoreSnapshot } from '@palmui/vue-core'
import { createFileUploadQueue, type FileUploadItem, type FileUploadRejection, type FileUploadQueueOptions } from '@palmui/upload'
import type { FileUploadProps } from './types.js'

interface QueueEvents {
  update(files: readonly File[]): void
  reject(rejections: readonly FileUploadRejection[]): void
  success(file: File, response: unknown): void
  error(file: File, error: unknown): void
}

export function useFileUploadQueue(source: MaybeRefOrGetter<FileUploadProps>, events: QueueEvents, allow?: (file: File) => boolean) {
  const config = () => toValue(source)
  const options = (): Omit<FileUploadQueueOptions, 'files'> => {
    const { modelValue, accept, multiple, maxFiles, maxFileSize, upload, autoUpload, concurrency, disabled } = config()
    return { controlled:modelValue!==undefined, accept, multiple, maxFiles, maxFileSize, upload, autoUpload, concurrency, disabled, allow }
  }
  const queue=createFileUploadQueue({ ...options(), files:config().modelValue??config().defaultValue??[] }, {
    onChange:events.update, onReject:events.reject, onSuccess:events.success, onError:events.error,
  })
  const snapshot=useStoreSnapshot(queue)
  const items=computed(()=>snapshot.value.items)
  const rejections=computed(()=>snapshot.value.rejections)
  const canUpload=computed(()=>snapshot.value.canUpload)
  let disposed=false
  watch(options,next=>queue.configure(next),{flush:'sync'})
  watch(()=>config().modelValue,next=>{if(next!==undefined)queue.setFiles(next)},{flush:'sync'})
  function add(batch:readonly File[]) {
    const controlled=config().modelValue!==undefined
    const auto=config().autoUpload
    const result=queue.add(batch)
    if(controlled&&auto&&result.accepted.length)void nextTick(()=>{if(!disposed&&config().autoUpload)queue.enqueue(result.accepted)})
  }
  onScopeDispose(()=>{disposed=true;queue.destroy()})
  return { add, remove:(item:FileUploadItem)=>queue.remove(item.id), cancel:(item:FileUploadItem)=>queue.cancel(item.id),
    retry:(item:FileUploadItem)=>queue.retry(item.id), uploadAll:queue.uploadAll, canUpload, rejections, items }
}

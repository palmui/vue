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
  // add() may be re-entered by a synchronous rejection or update handler.
  // Validation success alone is not evidence that the queue emitted a proposal.
  let addition: { proposal?: readonly File[] } | undefined
  const queue=createFileUploadQueue({ ...options(), files:config().modelValue??config().defaultValue??[] }, {
    onChange(files) {
      if(addition) addition.proposal=files
      events.update(files)
    },
    onReject:events.reject, onSuccess:events.success, onError:events.error,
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
    const previous=addition,attempt: { proposal?: readonly File[] }={}
    addition=attempt
    try {
      const result=queue.add(batch)
      if(controlled&&auto&&attempt.proposal&&result.accepted.length){
        const proposed=new Set(attempt.proposal)
        const accepted=result.accepted.filter(file=>proposed.has(file))
        if(accepted.length)void nextTick(()=>{
          const current=config()
          if(!disposed&&current.modelValue!==undefined&&current.autoUpload){
            // Only adopted files from this actual proposal may be sent.
            const adopted=new Set(current.modelValue)
            queue.enqueue(accepted.filter(file=>adopted.has(file)))
          }
        })
      }
    }finally{addition=previous}
  }
  function remove(item:FileUploadItem){
    const previous=addition
    addition=undefined
    try{queue.remove(item.id)}finally{addition=previous}
  }
  onScopeDispose(()=>{disposed=true;queue.destroy()})
  return { add, remove, cancel:(item:FileUploadItem)=>queue.cancel(item.id),
    retry:(item:FileUploadItem)=>queue.retry(item.id), uploadAll:queue.uploadAll, canUpload, rejections, items }
}

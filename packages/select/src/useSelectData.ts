import { computed, nextTick, onScopeDispose, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { createSelectData, mergeOptions, type AsyncOptionsFn, type SelectValue } from '@palmui/select';
import { useStoreSnapshot } from '@palmui/vue-core';
import type { SelectProps } from './types.js';

/** Selection and markup stay with the view; one independent controller owns the request chain. */
export function useSelectData<T extends Record<string, unknown>>(
  props: SelectProps<T>, active: MaybeRefOrGetter<boolean>, query: MaybeRefOrGetter<string>, valueOf:(option:T)=>SelectValue,
) {
  const data=createSelectData<T>(valueOf);
  const state=useStoreSnapshot(data);
  const remoteSearch=computed(()=>!props.groups?.length&&!props.cascade&&props.searchable!==false&&!!props.searchAsync&&
    (props.searchAsyncAlways||typeof props.options==='function'||!props.search));
  const useSearch=computed(()=>remoteSearch.value&&(toValue(query)!==''||
    (typeof props.options!=='function'&&(props.searchAsyncAlways||!props.options?.length))));
  const remote=computed(()=>useSearch.value||typeof props.options==='function');
  function reset(){
    const search=props.searchAsync,source=props.options,text=toValue(query);
    const load:AsyncOptionsFn<T>|undefined=useSearch.value&&search?context=>search(text,context):typeof source==='function'?source:undefined;
    // Invalidate immediately, but do not invoke a provider for intermediate
    // reactive inputs in the same turn (including a pending Vue prop patch).
    const loader:AsyncOptionsFn<T>|undefined=load?async context=>{
      await Promise.resolve();
      await nextTick();
      if(context?.signal.aborted)return {data:null};
      return load(context);
    }:undefined;
    data.reset({active:toValue(active)&&remote.value,items:remote.value?[]:Array.isArray(source)?source:[],loader,
      delay:text&&useSearch.value?props.debounceMs??300:0});
  }
  watch([()=>props.options,()=>props.searchAsync,()=>props.search,()=>props.searchable,()=>props.searchAsyncAlways,
    ()=>props.valueKey,()=>toValue(active),()=>remoteSearch.value?toValue(query):'',remote],reset,{immediate:true,flush:'sync'});
  onScopeDispose(()=>data.destroy());
  return {
    items:computed(()=>!remote.value&&Array.isArray(props.options)?mergeOptions([],props.options,valueOf):[...state.value.items]),
    isLoading:computed(()=>state.value.isLoading),isLoadingMore:computed(()=>state.value.isLoadingMore),
    error:computed(()=>state.value.error),hasMore:computed(()=>state.value.hasMore),revision:computed(()=>state.value.revision),
    remote,remoteSearch,loadMore:data.loadMore,retry:data.retry,
  };
}

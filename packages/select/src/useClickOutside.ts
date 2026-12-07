import { watchEffect, type Ref } from 'vue';
import { listenOutside } from '@palmui/popover';
export function useClickOutside(target: Ref<HTMLElement | null>, handler:(event:PointerEvent)=>void):void {
  watchEffect(cleanup=>{const el=target.value;if(el)cleanup(listenOutside(el,event=>handler(event as PointerEvent),false));},{flush:'post'});
}

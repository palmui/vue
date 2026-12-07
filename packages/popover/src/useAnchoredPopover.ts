import { nextTick, shallowRef, toValue, watch, type CSSProperties, type MaybeRefOrGetter } from 'vue';
import { observeAnchoredPosition, showNativePopover, type Placement, type Alignment, type Point, type Positioner } from '@palmui/popover';

export type AnchoredPlacement = Placement;
export interface AnchoredPopoverOptions {
  tokenPrefix?: string | undefined;
  fitAvailableHeight?: boolean | undefined;
  placement?: MaybeRefOrGetter<Placement> | undefined;
  point?: MaybeRefOrGetter<Point | null> | undefined;
  scrollBehavior?: 'dismiss' | 'reposition' | undefined;
  logicalAlignment?: boolean | undefined;
}
/** Vue owns visibility and rendering; the independent positioner owns DOM measurement and observers. */
export function useAnchoredPopover(
  panel: MaybeRefOrGetter<HTMLElement | null>,
  content: MaybeRefOrGetter<HTMLElement | null>,
  anchor: MaybeRefOrGetter<HTMLElement | null>,
  visible: MaybeRefOrGetter<boolean>,
  align: MaybeRefOrGetter<Alignment>,
  dismiss: () => void,
  positioned: () => void,
  revision: MaybeRefOrGetter<unknown> = undefined,
  options: AnchoredPopoverOptions = {},
) {
  const style = shallowRef<CSSProperties>({ visibility: 'hidden' });
  const placement = shallowRef<Placement>('bottom');
  watch(() => [toValue(visible),toValue(panel),toValue(content),toValue(anchor),toValue(align),toValue(revision),toValue(options.point),toValue(options.placement)] as const,
    async ([open,popup,inner,element,alignment,version,point,side], previous, cleanup) => {
      let cancelled=false;
      let binding:Positioner|undefined;
      cleanup(()=>{cancelled=true;binding?.destroy();});
      if(!open){style.value={...style.value,visibility:'hidden'};return;}
      if(!popup||!inner||!element)return;
      if(previous?.[5]!==version)inner.scrollTop=0;
      await nextTick();
      if(cancelled)return;
      if(!popup.isConnected||!element.isConnected){dismiss();return;}
      showNativePopover(popup);
      const current=observeAnchoredPosition({
        anchor:element,panel:popup,content:inner,align:alignment,placement:side,
        tokenPrefix:options.tokenPrefix??'nav-menu',fitAvailableHeight:options.fitAvailableHeight,
        logicalAlignment:options.logicalAlignment,point,scrollBehavior:options.scrollBehavior??'dismiss',
        onDismiss:()=>{if(!cancelled)dismiss();},
        onPosition(position){
          if(cancelled)return;
          placement.value=position.placement;
          style.value={left:position.left+'px',top:position.top+'px',width:position.width+'px',height:position.height+'px',
            maxHeight:position.maxHeight+'px','--palm-anchored-content-max-height':position.contentMaxHeight+'px',visibility:'visible'};
          void nextTick(()=>{if(!cancelled&&toValue(visible))positioned();});
        },
      });
      if(cancelled)current.destroy();else binding=current;
    },{flush:'post'});
  return {style,placement};
}

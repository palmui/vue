import {test,expect} from './coverage-fixture.mjs'

for(const mode of ['document','open','closed']){
  for(const handoff of [false,true]){
    test('Vue carousel '+(handoff?'preserves application focus':'restores visible focus')+' after first-slide rebuild in '+mode,async({page})=>{
      const errors=[]
      page.on('pageerror',error=>errors.push(error.message))
      await page.goto('/tests/browser/carousel-lifecycle.html')
      await expect(page.locator('body')).toHaveAttribute('data-ready','true')
      await page.evaluate(mode=>mountCarousel(mode),mode)
      await expect.poll(()=>page.evaluate(()=>api.ready())).toBe(true)
      try{
        await page.evaluate(handoff=>{
          const previous=api.host.querySelector('.carousel__arrow--prev')
          const next=api.host.querySelector('.carousel__arrow--next')
          if(!previous||!next||previous.getClientRects().length||!next.getClientRects().length||next.matches(':disabled'))
            throw Error('Expected only the next arrow to be visible')
          next.focus()
          if(api.active()!==next)throw Error('Initial carousel focus was not established')
          window.rebuildFocusAudit={old:next,calls:0,outside:document.createElement('button')}
          const audit=window.rebuildFocusAudit
          audit.outside.textContent='External focus target'
          document.body.append(audit.outside)
          if(handoff)next.addEventListener('blur',()=>{audit.calls++;audit.outside.focus()},{once:true})
        },handoff)
        await page.evaluate(()=>api.update({items:api.items.map(item=>({...item,title:'Updated '+item.title}))}))
        await expect.poll(()=>page.evaluate(()=>{
          const audit=window.rebuildFocusAudit
          const active=api.active()
          return {
            ready:api.ready(),oldDetached:!audit.old.isConnected,
            visibleInside:api.host.contains(active)&&!!active?.getClientRects().length,
            outside:document.activeElement===audit.outside,calls:audit.calls,
            caption:api.host.querySelector('.palm-ui-carousel__title')?.textContent,
            engines:api.host.querySelectorAll('.carousel').length,
          }
        })).toEqual({ready:true,oldDetached:true,visibleInside:!handoff,outside:handoff,calls:handoff?1:0,caption:'Updated Alpha',engines:1})
        expect(errors).toEqual([])
      }finally{
        await page.evaluate(()=>{api.destroy();window.rebuildFocusAudit?.outside.remove();delete window.rebuildFocusAudit})
      }
    })
  }
}

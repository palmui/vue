import {test,expect} from './coverage-fixture.mjs'

for(const mode of ['document','open','closed']){
  test('Vue carousel does not recreate a detached engine after reentrant unmount in '+mode,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
    await page.goto('/tests/browser/carousel-lifecycle.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    await page.evaluate(mode=>mountCarousel(mode),mode)
    await expect.poll(()=>page.evaluate(()=>api.ready())).toBe(true)
    const result=await page.evaluate(async()=>{
      const engine=api.host.querySelector('.carousel')
      const host=engine?.parentElement
      const arrow=host?.querySelector('.carousel__arrow--next')
      if(!engine||!host||!arrow||arrow.matches(':disabled')||!arrow.getClientRects().length)throw Error('Missing visible next arrow')
      arrow.focus()
      if(api.active()!==arrow)throw Error('Initial carousel focus was not established')
      let calls=0,destroyed=false
      const destroy=()=>{if(!destroyed){destroyed=true;api.destroy()}}
      const additions=[]
      const record=records=>{
        for(const entry of records)for(const node of entry.addedNodes)
          if(node instanceof Element&&(node.matches('.carousel')||node.querySelector('.carousel')))additions.push(node)
      }
      const observer=new MutationObserver(record)
      observer.observe(host,{childList:true})
      arrow.addEventListener('blur',()=>{calls++;destroy()},{once:true})
      try{
        await api.update({items:api.items.map(item=>({...item,title:'Replacement '+item.title}))})
        // Drain Vue's asynchronous rebuild and the engine's first layout frames.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        record(observer.takeRecords())
        return {calls,oldDetached:!engine.isConnected&&!arrow.isConnected,
          hostDetached:!host.isConnected,engines:host.querySelectorAll('.carousel').length,
          recreated:additions.length,empty:api.host.childElementCount===0}
      }finally{observer.disconnect();destroy()}
    })
    expect(result).toEqual({calls:1,oldDetached:true,hostDetached:true,engines:0,recreated:0,empty:true})
    expect(errors).toEqual([])
  })
}

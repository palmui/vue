import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.treeResources.read())
const frames=(page,count=4)=>page.evaluate(async count=>{
  for(let i=0;i<count;i++)await new Promise(resolve=>requestAnimationFrame(resolve))
},count)

for(const mode of ['document','open','closed'])
for(const [count,cycles] of [[10000,0],[300,4]]){
  test('virtual TreeView releases real observer targets in '+mode+' with '+count+' rows',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.addInitScript(()=>{
      // Instrument the real browser API without synthesizing measurements,
      // altering scheduling, or retaining disconnected observation targets.
      const Native=window.ResizeObserver
      const active=new Map(),owned=new WeakSet()
      let created=0,retired=0,callbacks=0
      const treeTarget=el=>el.matches('.palm-ui-tree__list[role=tree],.palm-ui-tree__item')
      class ObservedResizeObserver extends Native {
        constructor(callback){
          super((entries,observer)=>{
            if(owned.has(observer))callbacks++
            callback(entries,observer)
          })
        }
        observe(target,options){
          super.observe(target,options)
          if(!treeTarget(target))return
          if(!owned.has(this)){owned.add(this);created++}
          let targets=active.get(this)
          if(!targets){targets=new Set();active.set(this,targets)}
          targets.add(target)
        }
        unobserve(target){
          super.unobserve(target)
          const targets=active.get(this)
          targets?.delete(target)
          if(!targets?.size)active.delete(this)
        }
        disconnect(){
          super.disconnect()
          if(owned.has(this)){retired++;owned.delete(this)}
          active.delete(this)
        }
      }
      window.ResizeObserver=ObservedResizeObserver
      window.treeObserverAudit={
        read(root,wrappers){
          const targets=[...active.values()].flatMap(set=>[...set])
          return {active:active.size,targets:targets.length,created,retired,callbacks,
            detached:targets.filter(target=>!target.isConnected).length,
            foreign:targets.filter(target=>target!==root&&!wrappers.includes(target)).length,
            missing:[root,...wrappers].filter(target=>!targets.includes(target)).length}
        }
      }
    })
    await page.goto('/tests/browser/tree-virtual-resources.html?'+new URLSearchParams({mode,count:String(count)}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    function virtualState(state){
      expect(state.mounted).toBe(true)
      expect(state.height).toBe(240)
      expect(state.extent).toBe(count*56)
      // At most six intersecting rows, eight overscan rows and pinned rows.
      expect(state.rows).toBeLessThanOrEqual(20)
      expect(state.observations).toMatchObject({
        active:1,targets:state.rows+1,detached:0,foreign:0,missing:0
      })
      expect(state.visible.length).toBeGreaterThan(0)
      expect(state.visible[0].top).toBeLessThanOrEqual(.02)
      expect(state.visible.at(-1).bottom).toBeGreaterThanOrEqual(state.height-.02)
      for(const [index,row] of state.visible.entries()){
        expect(row.bottom-row.top).toBeCloseTo(56,4)
        expect(Math.abs(row.top+state.scroll-row.id*56)).toBeLessThanOrEqual(.02)
        if(index){
          expect(row.id).toBe(state.visible[index-1].id+1)
          expect(Math.abs(row.top-state.visible[index-1].bottom)).toBeLessThanOrEqual(.02)
        }
      }
    }
    try{
      await frames(page,5)
      virtualState(await read(page))
      for(let index=0;index<16;index++){
        const top=Math.floor((count*56-240)*((index*37)%101)/100)
        await page.evaluate(top=>window.treeResources.scroll(top),top)
        await frames(page)
        const state=await read(page)
        expect(state.scroll).toBe(top)
        virtualState(state)
      }
      for(let index=0;index<cycles;index++){
        await page.evaluate(()=>window.treeResources.resize(undefined))
        await frames(page)
        const off=await read(page)
        expect(off).toMatchObject({mounted:true,rows:count,
          observations:{active:0,targets:0,created:index+1,retired:index+1,detached:0,foreign:0}})
        await page.evaluate(()=>window.treeResources.resize(240))
        await frames(page,5)
        const on=await read(page)
        virtualState(on)
        expect(on.observations).toMatchObject({created:index+2,retired:index+1})
      }
      await page.evaluate(()=>window.treeResources.destroy())
      await frames(page)
      const destroyed=await read(page)
      expect(destroyed).toMatchObject({mounted:false,observations:{active:0,targets:0,created:cycles+1,retired:cycles+1}})
      expect(destroyed.observations.callbacks).toBeGreaterThan(0)
      await page.evaluate(()=>window.treeResources.changeWidth())
      await frames(page)
      expect((await read(page)).observations).toEqual(destroyed.observations)
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.treeResources.destroy())}
  })
}

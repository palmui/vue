import {test,expect} from './coverage-fixture.mjs'

async function coverage(tree){
  return tree.evaluate(root=>{
    const bounds=root.getBoundingClientRect()
    const viewport=root.clientHeight
    const identities=new Set(),keys=new Set(),identityErrors=[],geometryErrors=[]
    const rows=[...root.querySelectorAll('[role=treeitem]')].map(row=>{
      const rect=row.getBoundingClientRect(),label=row.textContent.trim(),match=/^Row (\d+)$/.exec(label)
      const id=match?Number(match[1]):-1
      if(id<0||id>=300||label!=='Row '+id||keys.has(id)||!row.id||identities.has(row.id))identityErrors.push(label)
      if(row.getAttribute('aria-level')!=='1'||row.getAttribute('aria-posinset')!==String(id+1)||row.getAttribute('aria-setsize')!=='300')identityErrors.push('ARIA '+label)
      keys.add(id);identities.add(row.id)
      const top=rect.top-bounds.top
      if(Math.abs(rect.height-56)>0.1||Math.abs(top+root.scrollTop-id*56)>0.1)geometryErrors.push(label)
      return {id,top,bottom:rect.bottom-bounds.top}
    })
    const visible=rows.filter(row=>row.bottom>0&&row.top<viewport)
    return {
      height:viewport,
      first:visible[0]?.id,last:visible.at(-1)?.id,
      covered:visible.length>0&&visible[0].top<=0.1&&visible.at(-1).bottom>=viewport-0.1
        &&visible.slice(1).every((row,i)=>row.id===visible[i].id+1&&Math.abs(row.top-visible[i].bottom)<0.1),
      count:rows.length,extent:root.scrollHeight,identityErrors,geometryErrors
    }
  })
}
for(const fallback of [false,true]){
  test(`TreeView remains usable through virtual viewport changes ${fallback?'without':'with'} ResizeObserver`,async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
    if(fallback)await page.addInitScript(()=>{Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true})})
    await page.goto('/tests/browser/tree-virtual-lifecycle.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const tree=page.getByRole('tree',{name:'Virtual lifecycle tree'})
    const complete={extent:16800,identityErrors:[],geometryErrors:[],covered:true}
    await expect.poll(()=>coverage(tree)).toMatchObject({...complete,height:240,first:0,last:4})
    await tree.evaluate(root=>root.scrollTop=5600)
    await expect.poll(()=>coverage(tree)).toMatchObject({...complete,first:100,last:104})
    await page.evaluate(()=>window.virtualAudit.resize(900))
    await expect.poll(()=>coverage(tree)).toMatchObject({...complete,height:900,first:100,last:116})
    expect((await coverage(tree)).count).toBeLessThan(40)
    await page.evaluate(()=>window.virtualAudit.resize(undefined))
    await expect(tree.getByRole('treeitem')).toHaveCount(300)
    await expect(tree.getByRole('treeitem')).toHaveText(Array.from({length:300},(_,i)=>'Row '+i))
    expect(await tree.getByRole('treeitem').evaluateAll(rows=>rows.map(row=>[row.getAttribute('aria-posinset'),row.getAttribute('aria-setsize')]))).toEqual(Array.from({length:300},(_,i)=>[String(i+1),'300']))
    await page.evaluate(()=>window.virtualAudit.resize(240))
    await expect.poll(()=>coverage(tree)).toMatchObject({...complete,height:240})
    expect((await coverage(tree)).count).toBeLessThan(40)
    const first=tree.getByRole('treeitem',{name:'Row 0',exact:true})
    await first.focus()
    await page.keyboard.press('End')
    const last=tree.getByRole('treeitem',{name:'Row 299',exact:true})
    await expect(last).toBeFocused()
    await expect(last).toBeInViewport({ratio:1})
    await expect.poll(()=>coverage(tree)).toMatchObject({...complete,last:299})
    await page.evaluate(()=>window.virtualAudit.destroy())
    await expect(tree).toHaveCount(0)
    expect(errors).toEqual([])
  })
}

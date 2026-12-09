import {test,expect} from './coverage-fixture.mjs'

async function coverage(tree){
  return tree.evaluate(root=>{
    const bounds=root.getBoundingClientRect()
    const viewport=root.clientHeight
    const rows=[...root.querySelectorAll('[role=treeitem]')].map(row=>{
      const rect=row.getBoundingClientRect()
      return {id:Number(row.textContent.trim().replace('Row ','')),top:rect.top-bounds.top,bottom:rect.bottom-bounds.top}
    })
    const visible=rows.filter(row=>row.bottom>0&&row.top<viewport)
    return {
      height:viewport,
      first:visible[0]?.id,last:visible.at(-1)?.id,
      covered:visible.length>0&&visible[0].top<=0.1&&visible.at(-1).bottom>=viewport-0.1
        &&visible.slice(1).every((row,i)=>row.id===visible[i].id+1&&Math.abs(row.top-visible[i].bottom)<0.1),
      count:rows.length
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
    await expect.poll(()=>coverage(tree)).toMatchObject({height:240,first:0,last:4,covered:true})
    await tree.evaluate(root=>root.scrollTop=5600)
    await expect.poll(()=>coverage(tree)).toMatchObject({first:100,last:104,covered:true})
    await page.evaluate(()=>window.virtualAudit.resize(900))
    await expect.poll(()=>coverage(tree)).toMatchObject({height:900,first:100,last:116,covered:true})
    expect((await coverage(tree)).count).toBeLessThan(40)
    await page.evaluate(()=>window.virtualAudit.resize(undefined))
    await expect(tree.getByRole('treeitem')).toHaveCount(300)
    await page.evaluate(()=>window.virtualAudit.resize(240))
    await expect.poll(()=>coverage(tree)).toMatchObject({height:240,covered:true})
    expect((await coverage(tree)).count).toBeLessThan(40)
    const first=tree.getByRole('treeitem',{name:'Row 0',exact:true})
    await first.focus()
    await page.keyboard.press('End')
    await expect(tree.getByRole('treeitem',{name:'Row 299',exact:true})).toBeFocused()
    await expect.poll(()=>coverage(tree)).toMatchObject({last:299,covered:true})
    await page.evaluate(()=>window.virtualAudit.destroy())
    await expect(tree).toHaveCount(0)
    expect(errors).toEqual([])
  })
}

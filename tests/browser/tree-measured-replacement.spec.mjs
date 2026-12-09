import {test,expect} from './coverage-fixture.mjs'

async function sample(tree){
  return tree.evaluate(root=>{
    const bounds=root.getBoundingClientRect()
    const identities=new Set(),keys=new Set(),identityErrors=[]
    const rows=[...root.querySelectorAll('[role=treeitem]')].map(row=>{
      const rect=row.getBoundingClientRect(),labelId=row.getAttribute('aria-labelledby')
      const label=labelId?row.getRootNode().getElementById(labelId)?.textContent?.trim():''
      const match=/^Row (\d+)$/.exec(label??''),id=match?Number(match[1]):-1
      if(id<0||id>=300||label!=='Row '+id||keys.has(id)||!row.id||identities.has(row.id))identityErrors.push(label??'Missing label')
      if(row.getAttribute('aria-posinset')!==String(id+1)||row.getAttribute('aria-setsize')!=='300'||row.getAttribute('aria-level')!=='1')identityErrors.push('ARIA '+label)
      identities.add(row.id);keys.add(id)
      return {id,top:rect.top-bounds.top,bottom:rect.bottom-bounds.top}
    })
    const viewport=root.clientHeight;
    const visible=rows.filter(row=>row.bottom>0&&row.top<viewport);
    const anchor=visible.find(row=>row.top<=0&&row.bottom>0);
    return {
      extent:root.scrollHeight,scroll:root.scrollTop,identityErrors,
      anchor:anchor?.id,delta:anchor?Math.abs(anchor.top):null,
      covered:viewport>0&&visible.length>0&&visible[0].top<=0.1&&visible.at(-1).bottom>=viewport-0.1
        &&visible.every((row,i)=>row.bottom>row.top&&(!i||row.id===visible[i-1].id+1&&Math.abs(row.top-visible[i-1].bottom)<0.1)),
      rows:rows.map(row=>({id:row.id,offset:row.top+root.scrollTop,height:row.bottom-row.top})),
    }
  })
}
for(const keepTall of [false,true]){
  test(`TreeView discards obsolete offscreen measurements ${keepTall?'but preserves unchanged rows':'after replacement'}`,async({page})=>{
    await page.goto('/tests/browser/tree-measured-replacement.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const tree=page.getByRole('tree',{name:'Measured tree'})
    // Measure the first twelve tall rows using real scrolling before leaving their window.
    await expect.poll(async()=>(await sample(tree)).extent).toBeGreaterThanOrEqual(17248)
    await tree.evaluate(root=>root.scrollTop=480)
    await expect.poll(async()=>(await sample(tree)).anchor).toBe(4)
    await tree.evaluate(root=>root.scrollTop=960)
    await expect.poll(async()=>(await sample(tree)).extent).toBe(17568)
    await tree.evaluate(root=>root.scrollTop=6184)
    await expect.poll(()=>sample(tree)).toMatchObject({extent:17568,anchor:96,delta:40,covered:true,identityErrors:[]})
    await expect(tree.getByRole('treeitem',{name:'Row 5',exact:true})).toHaveCount(0)
    await page.evaluate(value=>window.measurementAudit.replace(value),keepTall)
    const extent=keepTall?16864:16800
    const scroll=keepTall?5480:5416
    await expect.poll(()=>sample(tree)).toMatchObject({extent,scroll,anchor:96,delta:40,covered:true,identityErrors:[]})
    const after=await sample(tree)
    expect(after.rows.length).toBeGreaterThan(0)
    expect(after.rows.length).toBeLessThan(30)
    for(const row of after.rows){
      // Independent geometry: 300 fixed-height rows, with at most row 5 taller by 64 pixels.
      expect(row.offset).toBe(row.id*56+(keepTall&&row.id>5?64:0))
      expect(row.height).toBe(keepTall&&row.id===5?120:56)
    }
    // Return to the previously measured, offscreen row and verify actual
    // rendered height. A correct total extent alone does not prove its layout.
    await tree.evaluate(root=>root.scrollTop=5*56)
    await expect.poll(()=>sample(tree)).toMatchObject({extent,anchor:5,delta:0,covered:true,identityErrors:[]})
    const fifth=tree.getByRole('treeitem',{name:'Row 5',exact:true});
    await expect(fifth).toBeVisible()
    expect(await fifth.evaluate(row=>row.closest('.palm-ui-tree__item').getBoundingClientRect().height)).toBe(keepTall?120:56)
    const retained=await fifth.elementHandle()
    try{
      await page.evaluate(()=>window.measurementAudit.destroy())
      await expect(tree).toHaveCount(0)
      expect(await retained.evaluate(node=>node.isConnected)).toBe(false)
    }finally{await retained.dispose()}
  })
}

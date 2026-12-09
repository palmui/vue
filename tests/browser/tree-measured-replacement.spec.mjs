import {test,expect} from './coverage-fixture.mjs'

async function sample(tree){
  return tree.evaluate(root=>{
    const bounds=root.getBoundingClientRect()
    const rows=[...root.querySelectorAll('[role=treeitem]')].map(row=>{
      const rect=row.getBoundingClientRect()
      return {id:Number(row.getAttribute('aria-posinset'))-1,top:rect.top-bounds.top,bottom:rect.bottom-bounds.top}
    })
    const anchor=rows.find(row=>row.top<=0&&row.bottom>0)
    return {
      extent:root.scrollHeight,scroll:root.scrollTop,
      anchor:anchor?.id,delta:anchor?-anchor.top:null,
      covered:rows.filter(row=>row.bottom>0&&row.top<root.clientHeight)
        .every((row,i,visible)=>!i||row.id===visible[i-1].id+1&&Math.abs(row.top-visible[i-1].bottom)<0.1),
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
    await expect.poll(()=>sample(tree)).toMatchObject({extent:17568,anchor:96,delta:40,covered:true})
    await expect(tree.getByRole('treeitem',{name:'Row 5',exact:true})).toHaveCount(0)
    await page.evaluate(value=>window.measurementAudit.replace(value),keepTall)
    const extent=keepTall?16864:16800
    const scroll=keepTall?5480:5416
    await expect.poll(()=>sample(tree)).toMatchObject({extent,scroll,anchor:96,delta:40,covered:true})
    const after=await sample(tree)
    for(const row of after.rows){
      // Independent geometry: 300 fixed-height rows, with at most row 5 taller by 64 pixels.
      expect(row.offset).toBe(row.id*56+(keepTall&&row.id>5?64:0))
      expect(row.height).toBe(keepTall&&row.id===5?120:56)
    }
    await page.evaluate(()=>window.measurementAudit.destroy())
    await expect(tree).toHaveCount(0)
  })
}

import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.providerAudit.read())
const calls=async page=>(await read(page)).calls
const request=(kind,generation,query,aborted=false)=>({kind,generation,query,aborted})
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
function errorsFor(page){
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
  return errors
}

test('select retains the accepted async label when closing and refreshes it on the next page',async({page})=>{
  await page.goto('/tests/browser/select-provider-lifecycle.html')
  const trigger=page.getByRole('combobox',{name:'Provider audit'})
  await trigger.click()
  await expect.poll(()=>calls(page)).toHaveLength(1)
  await page.evaluate(()=>window.providerAudit.complete(0,'Alpha',3))
  await page.getByRole('option',{name:'Alpha'}).click()
  await expect(trigger).toHaveAttribute('aria-expanded','false')
  await expect(trigger).toContainText('Alpha')
  await trigger.click()
  await expect.poll(()=>calls(page)).toHaveLength(2)
  await expect(trigger).toContainText('Alpha')
  await page.evaluate(()=>window.providerAudit.complete(1,'Updated',3))
  await expect(page.getByRole('option',{name:'Updated'})).toHaveAttribute('aria-selected','true')
  await page.keyboard.press('Escape')
  await expect(trigger).toContainText('Updated')
  await page.evaluate(()=>window.providerAudit.setValue(null))
  await expect(trigger).not.toContainText('Updated')
  await page.evaluate(()=>window.providerAudit.setValue(3))
  await expect(trigger).toHaveText('3')
})

test('select discards the remote record if the parent declines the new value',async({page})=>{
  await page.goto('/tests/browser/select-provider-lifecycle.html?action=reject')
  const trigger=page.getByRole('combobox',{name:'Provider audit'})
  await trigger.click()
  await expect.poll(()=>calls(page)).toHaveLength(1)
  await page.evaluate(()=>window.providerAudit.complete(0,'Rejected',3))
  await page.getByRole('option',{name:'Rejected'}).click()
  await expect(trigger).toHaveAttribute('aria-expanded','false')
  await page.evaluate(()=>window.providerAudit.setValue(3))
  await expect(trigger).toHaveText('3')
})

test('select keeps separate tags for numeric and string IDs across async closes',async({page})=>{
  await page.goto('/tests/browser/select-provider-lifecycle.html?action=multiple')
  const trigger=page.getByRole('combobox',{name:'Provider audit'})
  for(const [index,label,id] of [[0,'Alpha',0],[1,'Beta','0']]){
    await trigger.click()
    await expect.poll(()=>calls(page)).toHaveLength(index+1)
    await page.evaluate(([i,name,value])=>window.providerAudit.complete(i,name,value),[index,label,id])
    await page.getByRole('option',{name:label}).click()
    await expect(trigger).toHaveAttribute('aria-expanded','false')
  }
  await expect(page.getByRole('listitem')).toHaveText(['Alpha','Beta'])
})

for(const replaceQuery of [false,true]){
  test('select invokes only the latest provider after replacing both sources (query changed='+replaceQuery+')',async({page})=>{
    const errors=errorsFor(page)
    await page.goto('/tests/browser/select-provider-lifecycle.html')
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const trigger=page.getByRole('combobox',{name:'Provider audit'}),list=page.getByRole('listbox')
    const input=page.getByRole('textbox',{name:'Find'})
    try{
      await trigger.click()
      await expect.poll(()=>calls(page)).toEqual([request('base',0,'')])
      await page.evaluate(()=>window.providerAudit.complete(0,'Initial'))
      await expect(list.getByRole('option')).toHaveText(['Initial'])
      await input.fill('first')
      await expect.poll(()=>calls(page)).toEqual([request('base',0,''),request('search',0,'first')])
      await expect(list).toHaveAttribute('aria-busy','true')
      const query=replaceQuery?'final':'first'
      await page.evaluate(next=>window.providerAudit.swap(next),replaceQuery?query:null)
      const expected=[request('base',0,''),request('search',0,'first',true),request('search',1,query)]
      await expect.poll(()=>calls(page)).toEqual(expected)
      await page.evaluate(()=>window.providerAudit.complete(1,'Obsolete'))
      await frames(page)
      await expect(list).toHaveAttribute('aria-busy','true')
      await expect(list.getByRole('option',{name:'Obsolete',exact:true})).toHaveCount(0)
      await page.evaluate(()=>window.providerAudit.complete(2,'Current'))
      await expect(list.getByRole('option')).toHaveText(['Current'])
      await expect(list).toHaveAttribute('aria-busy','false')
      expect(await calls(page)).toEqual(expected)
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.providerAudit.destroy())}
  })
}

for(const action of ['close','destroy','disable']){
  test('select does not invoke a provider invalidated during its opening event ('+action+')',async({page})=>{
    const errors=errorsFor(page)
    await page.goto('/tests/browser/select-provider-lifecycle.html?action='+action)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    try{
      await page.evaluate(()=>window.providerAudit.open())
      await frames(page)
      const destroyed=action==='destroy'
      await expect.poll(()=>read(page)).toEqual({opens:1,closes:destroyed?0:1,destroyed,mounted:!destroyed,open:false,calls:[]})
      await expect(page.getByRole('listbox')).toHaveCount(0)
      if(!destroyed){
        await page.evaluate(()=>window.providerAudit.enable())
        await page.getByRole('combobox',{name:'Provider audit'}).click()
        await expect.poll(()=>calls(page)).toEqual([request('base',0,'')])
        await page.evaluate(()=>window.providerAudit.complete(0,'Reopened'))
        await expect(page.getByRole('listbox').getByRole('option')).toHaveText(['Reopened'])
      }
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.providerAudit.destroy())}
  })
}

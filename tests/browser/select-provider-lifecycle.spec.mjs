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

import {test, expect} from './coverage-fixture.mjs'

for(const variant of ['solid','outline'])for(const mode of ['enabled','explicit','inherited','legend']){
  test(`TagInput ${variant} edit obeys the ${mode} fieldset state`,async({page})=>{
    const query=new URLSearchParams({mode,variant})
    if(mode==='legend')query.set('legend','')
    await page.goto('/tests/browser/tag-fieldset.html?'+query)
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const before=page.getByRole('button',{name:'Before'})
    const draft=page.getByRole('textbox',{name:'Tags',exact:true})
    const chip=page.getByText('Alpha',{exact:true})
    const editor=page.getByRole('textbox',{name:'Edit Alpha'})
    const inactive=mode==='explicit'||mode==='inherited'
    const state=()=>page.evaluate(()=>fieldsetAudit.state())
    const original={tags:['Alpha','Beta'],changes:[],rejected:[],submitted:inactive?[]:['Alpha','Beta']}
    if(inactive)await expect(draft).toBeDisabled()
    else await expect(draft).toBeEnabled()
    expect(await state()).toEqual(original)

    await chip.dblclick()
    if(inactive){
      await expect(editor).toHaveCount(0)
      await expect(chip).toBeVisible()
      expect(await state()).toEqual(original)
    }else{
      await expect(editor).toBeFocused()
      await expect(editor).toBeEnabled()
      await editor.press('Escape')
      await expect(chip).toBeVisible()
      await expect(page.getByRole('button',{name:'Remove Alpha'})).toBeFocused()
      expect(await state()).toEqual(original)
    }

    if(mode==='inherited'){
      await page.evaluate(()=>fieldsetAudit.enable())
      await expect(draft).toBeEnabled()
      await before.focus()
      await page.keyboard.press('Tab')
      await expect(draft).toBeFocused()
      expect(await state()).toEqual({...original,submitted:['Alpha','Beta']})
      await chip.dblclick()
      await expect(editor).toBeFocused()
    }
  })
}

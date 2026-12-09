import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.cascadeNavigationAudit.read())
for(const mode of ['document','open','closed']){
  for(const action of ['enter','back']){
    for(const handoff of ['none','local','outer','inside','blur-local','blur-outer','redirect','reject','unmount']){
      test('cascade panel '+action+' respects '+handoff+' in '+mode,async({page})=>{
        const errors=[]
        page.on('pageerror',error=>errors.push(error.message))
        page.on('console',message=>{if(message.type()==='error')errors.push(message.text())})
        await page.goto('/tests/browser/select-cascade-panel-navigation.html')
        await expect(page.locator('body')).toHaveAttribute('data-ready','true')
        await page.evaluate(args=>window.mountCascadeNavigation(args),{mode,action,handoff})
        try{
          await page.keyboard.press(action==='enter'?'ArrowRight':'ArrowLeft')
          const initialPath=action==='enter'?[]:['parent']
          const path=handoff==='redirect'?['other']:['reject','unmount'].includes(handoff)?initialPath:action==='enter'?['parent']:[]
          const focus=handoff==='none'?(action==='enter'?'First':'Parent'):
            handoff==='reject'?(action==='enter'?'Parent':'Second'):
            ['redirect','unmount'].includes(handoff)?'other':handoff.replace(/^blur-/,'')
          const expected={
            focus,path,events:action==='enter'?[['expand','parent',0]]:[['collapse',0]],
            calls:Number(['local','outer','inside','blur-local','blur-outer'].includes(handoff)),
            destroyed:handoff==='unmount',
            labels:handoff==='unmount'?[]:path[0]==='other'?['Unrelated']:path[0]==='parent'?['Disabled','First','Second']:['Other','Parent'],
          }
          await expect.poll(()=>read(page)).toEqual(expected)
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
          expect(await read(page)).toEqual(expected)
          expect(errors).toEqual([])
        }finally{await page.evaluate(()=>window.cascadeNavigationAudit?.destroy())}
      })
    }
  }
}

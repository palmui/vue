import {test,expect} from './coverage-fixture.mjs'

const read=page=>page.evaluate(()=>window.linkAudit.read())
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
for(const presentation of ['desktop','mobile'])for(const location of ['root','panel'])for(const mode of ['normal','ctrl','meta','shift','alt','middle','prevented','button-ctrl','retain']){
  test('Vue nav '+presentation+' '+location+' preserves '+mode+' activation',async({page})=>{
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    await page.goto('/tests/browser/nav-menu-link-activation.html?'+new URLSearchParams({presentation,location,mode}))
    await expect(page.locator('body')).toHaveAttribute('data-ready','true')
    const mobile=presentation==='mobile'
    const target=page.getByRole(mode==='button-ctrl'?'button':'link',{name:'Chosen',exact:true})
    const initial={model:'initial',open:'products',mobileOpen:mobile,
      selections:[],valueUpdates:[],openUpdates:[],mobileUpdates:[]}
    const ignored=['ctrl','meta','shift','alt','middle','prevented'].includes(mode)
    const retained=ignored||mode==='retain'
    const expected=ignored?initial:{
      model:'chosen',open:retained?'products':null,mobileOpen:mobile&&retained,
      selections:[{value:'chosen',prevented:false}],valueUpdates:['chosen'],
      openUpdates:retained?[]:[null],mobileUpdates:mobile&&!retained?[false]:[]
    }
    try{
      await expect(target).toBeVisible()
      await frames(page)
      expect(await read(page)).toEqual(initial)
      // Let the component handle the actual native event first. Prevent
      // browser navigation only at the window boundary, so the assertion
      // observes whether the component itself changed defaultPrevented.
      const outcome=await target.evaluate((el,mode)=>{
        if(mode==='prevented')el.addEventListener('click',event=>event.preventDefault(),{once:true,capture:true})
        let observed=null
        const after=event=>{observed=event.defaultPrevented;event.preventDefault()}
        window.addEventListener('click',after,{once:true})
        try{
          el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,composed:true,
            button:mode==='middle'?1:0,ctrlKey:mode==='ctrl'||mode==='button-ctrl',metaKey:mode==='meta',
            shiftKey:mode==='shift',altKey:mode==='alt'}))
          return observed
        }finally{window.removeEventListener('click',after)}
      },mode)
      expect(outcome).toBe(mode==='prevented')
      await expect.poll(()=>read(page)).toEqual(expected)
      await frames(page)
      expect(await read(page)).toEqual(expected)
      if(retained)await expect(target).toBeVisible()
      expect(errors).toEqual([])
    }finally{await page.evaluate(()=>window.linkAudit.destroy())}
  })
}

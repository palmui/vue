import {test,expect} from './coverage-fixture.mjs';
test.use({timezoneId:'Pacific/Apia'});
test('Vue booking navigates across an absent civil day and confirms the selected date',async({page})=>{
  await page.goto('/tests/browser/booking-week.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const previous=page.getByRole('button',{name:'Previous week'}),next=page.getByRole('button',{name:'Next week'});
  const dates=page.locator('.palm-ui-appointment-booking__days');
  const confirm=page.getByRole('button',{name:'Confirm appointment'});
  const time=page.getByRole('radio',{name:'09:00'});
  const dateButton=name=>dates.getByRole('button',{name,exact:true});
  const read=()=>page.evaluate(()=>({selected:window.api.selected(),proposals:[...window.api.proposals],requests:[...window.api.requests]}));
  const week=()=>dates.getByRole('button').evaluateAll(buttons=>buttons.map(button=>({
    label:button.getAttribute('aria-label'),enabled:!button.disabled,selected:button.getAttribute('aria-pressed')==='true'
  })));
  const verifyWeek=async(labels,enabled,selected=null)=>{
    await expect.poll(week).toEqual(labels.map(label=>({label,enabled:enabled.includes(label),selected:label===selected})));
  };
  // Independent civil calendar fixtures: Samoa skipped Friday December 30,
  // 2011. A nominal week must not borrow a day from the following week.
  const firstWeek=['Friday, December 23, 2011','Saturday, December 24, 2011','Sunday, December 25, 2011',
    'Monday, December 26, 2011','Tuesday, December 27, 2011','Wednesday, December 28, 2011','Thursday, December 29, 2011'];
  const skippedWeek=['Saturday, December 31, 2011','Sunday, January 1, 2012','Monday, January 2, 2012',
    'Tuesday, January 3, 2012','Wednesday, January 4, 2012','Thursday, January 5, 2012'];
  const finalWeek=['Friday, January 6, 2012','Saturday, January 7, 2012','Sunday, January 8, 2012',
    'Monday, January 9, 2012','Tuesday, January 10, 2012','Wednesday, January 11, 2012','Thursday, January 12, 2012'];
  await expect(previous).toBeDisabled();
  await verifyWeek(firstWeek,[firstWeek[0],firstWeek[6]],firstWeek[0]);
  await expect(confirm).toBeDisabled();
  await time.check();
  await expect(time).toBeChecked();
  const firstSelection={date:'2011-12-23',slotId:'slot'};
  await expect.poll(read).toEqual({selected:firstSelection,proposals:[firstSelection],requests:[]});
  await next.click();
  await verifyWeek(skippedWeek,[skippedWeek[0]]);
  await next.click();
  await expect(next).toBeDisabled();
  await verifyWeek(finalWeek,[finalWeek[0]]);
  // Moving the viewport must not silently change the booking.
  await expect.poll(read).toEqual({selected:firstSelection,proposals:[firstSelection],requests:[]});
  await previous.click();
  await verifyWeek(skippedWeek,[skippedWeek[0]]);
  await dateButton(skippedWeek[0]).click();
  await verifyWeek(skippedWeek,[skippedWeek[0]],skippedWeek[0]);
  const dateSelection={date:'2011-12-31',slotId:null},finalSelection={date:'2011-12-31',slotId:'slot'};
  // Both dates offer a slot with the same ID. It must still be reselected.
  await expect(time).not.toBeChecked();
  await expect(confirm).toBeDisabled();
  await expect.poll(read).toEqual({selected:dateSelection,proposals:[firstSelection,dateSelection],requests:[]});
  await time.check();
  await expect(time).toBeChecked();
  await expect(confirm).toBeEnabled();
  await confirm.click();
  const request={date:'2011-12-31',slot:{id:'slot',label:'09:00'},timeZone:'Pacific/Apia'};
  await expect.poll(read).toEqual({selected:finalSelection,proposals:[firstSelection,dateSelection,finalSelection],requests:[request]});
  await previous.click();
  await expect(previous).toBeDisabled();
  await verifyWeek(firstWeek,[firstWeek[0],firstWeek[6]]);
  await page.evaluate(()=>window.api.update('2011-12-29',6));
  await verifyWeek(firstWeek.slice(1),[firstWeek[6]],firstWeek[6]);
  await expect(time).not.toBeChecked();
  await expect(confirm).toBeDisabled();
  expect(await read()).toEqual({selected:{date:'2011-12-29',slotId:null},proposals:[firstSelection,dateSelection,finalSelection],requests:[request]});
});

for (const activation of ['pointer','keyboard']) {
  test(`Vue booking respects a canceled ${activation} Confirm activation`,async({page})=>{
    await page.goto('/tests/browser/booking-week.html');
    await expect(page.locator('body')).toHaveAttribute('data-ready','true');
    await page.getByRole('radio',{name:'09:00'}).check();
    const confirm=page.getByRole('button',{name:'Confirm appointment'});
    await expect(confirm).toBeEnabled();
    await confirm.evaluate(button=>{
      const app=button.closest('#app');
      app.addEventListener('click',event=>event.preventDefault(),{once:true,capture:true});
      app.addEventListener('click',event=>{
        window.api.confirmClick={trusted:event.isTrusted,canceled:event.defaultPrevented};
      },{once:true});
    });
    const activate=()=>activation==='pointer'?confirm.click():confirm.press('Enter');
    const read=()=>page.evaluate(()=>({
      click:window.api.confirmClick,selected:window.api.selected(),proposals:window.api.proposals,requests:window.api.requests,
    }));
    await activate();
    const selection={date:'2011-12-23',slotId:'slot'};
    const unchanged={click:{trusted:true,canceled:true},selected:selection,proposals:[selection],requests:[]};
    expect(await read()).toEqual(unchanged);
    await expect(confirm).toBeEnabled();
    await activate();
    expect(await read()).toEqual({
      ...unchanged,requests:[{date:'2011-12-23',slot:{id:'slot',label:'09:00'},timeZone:'Pacific/Apia'}],
    });
  });
}

for (const view of ['week','month']) {
  test(`Vue booking respects a canceled ${view} date click`,async({page})=>{
    await page.goto('/tests/browser/booking-week.html');
    await expect(page.locator('body')).toHaveAttribute('data-ready','true');
    await page.evaluate(view=>window.api.setView(view),view);
    const time=page.getByRole('radio',{name:'09:00'});
    const confirm=page.getByRole('button',{name:'Confirm appointment'});
    const day=view==='week'
      ? page.getByRole('button',{name:'Thursday, December 29, 2011',exact:true})
      : page.locator('.sdp-calendar__day:not(.is-outside)').filter({hasText:/^29$/});
    await time.check();
    await day.evaluate(button=>{
      const app=button.closest('#app');
      app.addEventListener('click',event=>event.preventDefault(),{once:true,capture:true});
      app.addEventListener('click',event=>{
        window.api.dateClick={trusted:event.isTrusted,canceled:event.defaultPrevented};
      },{once:true});
    });
    const read=()=>page.evaluate(()=>({
      click:window.api.dateClick,selected:window.api.selected(),proposals:window.api.proposals,requests:window.api.requests,
    }));
    const initial={date:'2011-12-23',slotId:'slot'};
    const canceled={click:{trusted:true,canceled:true},selected:initial,proposals:[initial],requests:[]};
    await day.click();
    expect(await read()).toEqual(canceled);
    await expect(time).toBeChecked();
    await expect(confirm).toBeEnabled();
    await day.click();
    const selected={date:'2011-12-29',slotId:null};
    expect(await read()).toEqual({...canceled,selected,proposals:[initial,selected]});
    await expect(time).not.toBeChecked();
    await expect(confirm).toBeDisabled();
  });
}

async function openBookingAudit(page){
  await page.goto('/tests/browser/booking-refresh.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
}

for(const locale of ['th-TH','th-TH-u-ca-gregory','en-US']){
  test('Vue booking dates use one calendar in each view for '+locale,async({page})=>{
    await openBookingAudit(page);
    const update=patch=>page.evaluate(patch=>window.audit.update(patch),patch);
    const summary=page.locator('.palm-ui-appointment-booking__summary');
    const weekRange=page.locator('.palm-ui-appointment-booking__week-nav [aria-live]');
    await update({locale});
    const weekYear=locale==='th-TH'?'2569':'2026';
    await expect(weekRange).toContainText(weekYear);
    await expect(summary).toContainText(weekYear);
    await update({view:'month'});
    await expect(page.locator('.sdp-calendar__caption')).toContainText('2026');
    await expect(page.locator('.sdp-calendar__day:not(.is-outside)').filter({hasText:/^14$/})).toHaveAccessibleName(/2026/);
    await expect(summary).toContainText('2026');
    await page.getByRole('button',{name:'Confirm appointment'}).click();
    expect(await page.evaluate(()=>window.audit.read())).toEqual({
      value:{date:'2026-07-14',slotId:'a'},events:[],requests:[
        {date:'2026-07-14',slot:{id:'a',label:'09:00'},timeZone:'Europe/Stockholm'},
      ],
    });
    await update({view:'week'});
    await expect(summary).toContainText(weekYear);
  });
}

for(const refresh of ['same availability','replacement slot','later bounds','earlier bounds','explicit date','unavailable day']){
  test('Vue week refresh reconciles the browsed week for '+refresh,async({page})=>{
    await openBookingAudit(page);
    const dates=['2026-07-14','2026-07-21','2026-07-28'];
    const days=dates.map(date=>({date,slots:[{id:'a',label:'09:00'}]}));
    await page.getByRole('button',{name:'Next week'}).click();
    const middle=page.getByRole('button',{name:'Tuesday, July 21, 2026'});
    await middle.focus();
    if(refresh==='replacement slot') days[1].slots=[{id:'b',label:'10:00'}];
    if(refresh==='unavailable day') days[1].slots=[];
    const next={date:dates[2],slotId:null};
    const patch=refresh==='later bounds'?{days:days.slice(2)}:
      refresh==='earlier bounds'?{days:days.slice(0,1)}:refresh==='explicit date'?{days,modelValue:next}:{days};
    const read=()=>page.evaluate(()=>window.audit.read());
    await page.evaluate(patch=>window.audit.update(patch),patch);
    expect(await read()).toEqual({value:refresh==='explicit date'?next:{date:dates[0],slotId:'a'},events:[],requests:[]});
    if(refresh==='later bounds'||refresh==='explicit date'){
      await expect(page.getByRole('button',{name:'Tuesday, July 28, 2026'})).toBeEnabled();
      await expect(middle).toHaveCount(0);
    }else if(refresh==='earlier bounds'){
      await expect(page.getByRole('button',{name:'Tuesday, July 14, 2026'})).toBeEnabled();
      await expect(middle).toHaveCount(0);
    }else if(refresh==='unavailable day'){
      await expect(middle).toBeDisabled();
    }else{
      await expect(middle).toBeFocused();
      await page.keyboard.press('Enter');
      const chosen={date:dates[1],slotId:null};
      expect(await read()).toEqual({value:chosen,events:[chosen],requests:[]});
    }
  });
}

async function differentPixels(page, first, second){
  return page.evaluate(async([first,second])=>{
    async function pixels(encoded){
      const image=new Image();
      image.src='data:image/png;base64,'+encoded;
      await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=image.width;
      canvas.height=image.height;
      const context=canvas.getContext('2d');
      context.drawImage(image,0,0);
      return context.getImageData(0,0,image.width,image.height);
    }
    const a=await pixels(first),b=await pixels(second);
    if(a.width!==b.width||a.height!==b.height)throw new Error('Card bounds changed during paint comparison');
    let changed=0;
    for(let i=0;i<a.data.length;i+=4){
      if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2]||a.data[i+3]!==b.data[i+3])changed++;
    }
    return changed;
  },[first.toString('base64'),second.toString('base64')]);
}

for(const variant of ['soft','solid']){
  for(const palette of ['ordinary','forced light','forced dark']){
    for(const description of [false,true]){
      test(variant+' Vue disabled card remains visible in '+palette+' with description '+description,async({page,browserName})=>{
        test.skip(browserName!=='chromium','Uses Chromium forced-colors emulation');
        await page.emulateMedia({forcedColors:palette==='ordinary'?'none':'active',colorScheme:palette==='forced dark'?'dark':'light'});
        await openBookingAudit(page);
        const setUnavailable=disabled=>page.evaluate(({variant,description,disabled})=>
          window.audit.setSlots(variant,description,disabled),{variant,description,disabled});
        await setUnavailable(true);
        await page.mouse.move(1,1);
        const unavailable=page.getByRole('radio',{name:/10:00/});
        const card=unavailable.locator('..').locator('.palm-ui-time-slot-picker__card');
        const capture=async()=>{
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          return card.screenshot({animations:'disabled'});
        };
        await expect(unavailable).toBeDisabled();
        if(description)await expect(card).toContainText('30 min');
        const disabled=await capture();
        await setUnavailable(false);
        await expect(unavailable).toBeEnabled();
        const enabled=await capture();
        await setUnavailable(true);
        await expect(unavailable).toBeDisabled();
        const restored=await capture();
        const repeatNoise=await differentPixels(page,disabled,restored);
        expect(await differentPixels(page,disabled,enabled)).toBeGreaterThan(Math.max(100,repeatNoise*4));
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button',{name:'Before'})).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(page.getByRole('radio',{name:/09:00/})).toBeFocused();
        await page.keyboard.press('ArrowRight');
        await expect(page.getByRole('radio',{name:/11:00/})).toBeChecked();
        await expect(unavailable).not.toBeChecked();
        expect(await page.evaluate(()=>window.audit.events)).toEqual(['c']);
      });
    }
  }
}

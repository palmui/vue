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

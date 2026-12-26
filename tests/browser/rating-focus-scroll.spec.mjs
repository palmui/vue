import { test, expect } from './coverage-fixture.mjs';

for (const direction of ['ltr','rtl']) for (const [width,textSize] of [[288,16],[240,32],[288,32],[388,32]]) {
  test(`compact rating focus ${direction} ${width}px text ${textSize}px`, async ({page}) => {
    await page.setViewportSize({width:Math.max(320,width+32),height:650});
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.goto(`/tests/browser/rating-focus-scroll.html?width=${width}&text=${textSize}&dir=${direction}`);
    await expect(page.locator('body')).toHaveAttribute('data-ready','true');
    const read=()=>page.evaluate(()=>readRating());
    async function selected(score,changes) {
      await expect.poll(async()=> {
        const state=await read(),item=state.items.find(i=>i.value===score);
        return {value:state.value,changes:state.changes,checked:state.items.filter(i=>i.checked==='true').map(i=>i.value),
          focus:item.focus,visible:item.left>=-1&&item.right>=-1&&item.hit};
      }).toEqual({value:score,changes,checked:[score],focus:true,visible:true});
    }
    await page.keyboard.press('Tab'); await selected(7,[]);
    await page.keyboard.press('End'); await selected(10,[10]);
    await page.keyboard.press('Home'); await selected(1,[10,1]);
  });
}

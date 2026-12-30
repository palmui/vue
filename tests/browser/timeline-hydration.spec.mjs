import { test, expect } from './coverage-fixture.mjs';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Timeline } from '@palmui/vue-feedback';

const props = {
 locale:'en-US', groupByDay:true, now:'2026-12-20T12:00:00Z',
 items:[
  {id:'first', title:'First event', date:'2026-12-19T23:30:00Z', details:'First details'},
  {id:'second', title:'Second event', date:'2026-12-20T00:30:00Z', details:'Second details'},
 ],
};

test.use({timezoneId:'America/New_York'});

test('Timeline hydrates UTC day groups in a browser with a different default zone', async ({page}) => {
 const diagnostics = [];
 page.on('pageerror', error => diagnostics.push(error.message));
 page.on('console', message => { if (/\b(hydration|mismatch)\b/i.test(message.text())) diagnostics.push(message.text()); });
 const inputs = {...props, timeZone:'UTC'};
 const markup = await renderToString(createSSRApp({render:() => h(Timeline, {...inputs, expandedKeys:[]})}));
 await page.goto('/tests/browser/timeline-hydration.html');
 await page.waitForFunction(() => typeof window.mountTimeline === 'function');
 const read = await page.evaluate(data => mountTimeline(data), {markup, props:inputs});
 const expected = [
  {day:'yesterday', rows:[{title:'First event', time:'11:30 PM'}]},
  {day:'today', rows:[{title:'Second event', time:'12:30 AM'}]},
 ];
 expect(read).toMatchObject({before:expected, after:expected, count:12, retained:true, references:true, stableIds:true, warnings:[]});
 expect(new Set(read.ids).size).toBe(4);
 expect(await page.evaluate(() => timelineAudit.updates())).toEqual([]);
 await page.getByRole('button', {name:'Second event'}).press('Enter');
 await expect(page.getByRole('button', {name:'Second event'})).toHaveAttribute('aria-expanded', 'true');
 await expect(page.getByText('Second details')).toBeVisible();
 expect(await page.evaluate(() => timelineAudit.updates())).toEqual([['second']]);
 expect(await page.evaluate(() => timelineAudit.unmount())).toBe(true);
 expect(diagnostics).toEqual([]);
});

test('A client-only Timeline uses the browser zone when timeZone is omitted', async ({page}) => {
 await page.goto('/tests/browser/timeline-hydration.html');
 await page.waitForFunction(() => typeof window.mountTimeline === 'function');
 const read = await page.evaluate(props => mountTimeline({props, markup:''}), props);
 expect(read.after).toEqual([{day:'yesterday', rows:[
  {title:'First event', time:'6:30 PM'}, {title:'Second event', time:'7:30 PM'},
 ]}]);
 expect(read.references).toBe(true);
});

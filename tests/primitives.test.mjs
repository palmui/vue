import test from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Avatar, AvatarGroup, Badge, Progress, Spinner, avatarSizes, avatarShapes, avatarGroupLayouts } from '@palmui/vue-primitives';
import { Avatar as AggregateAvatar, Progress as AggregateProgress } from '@palmui/vue';

const render = (component, props = {}, slots) => renderToString(createSSRApp({ render: () => h(component, props, slots) }));

test('aggregate exports the same presentation components and variant contracts', () => {
  assert.equal(Avatar, AggregateAvatar);
  assert.equal(Progress, AggregateProgress);
  assert.deepEqual(avatarSizes, ['sm', 'md', 'lg', 'xl']);
  assert.deepEqual(avatarShapes, ['circle', 'rounded']);
  assert.deepEqual(avatarGroupLayouts, ['stack', 'row']);
});
test('avatar preserves accessible name, Unicode initials, and decorative image semantics', async () => {
  const html = await render(Avatar, { name: ' Анна Петрова ', src: '/avatar.svg', tone: 'accent', size: 'lg', shape: 'rounded' });
  assert.match(html, /aria-label="Анна Петрова"/);
  assert.match(html, />АП</);
  assert.match(html, /<img[^>]+\salt(?:=""|(?=\s|>))/);
  assert.match(html, /palm-ui-avatar--lg/);
  assert.match(html, /data-shape="rounded"/);
  assert.match(await render(Avatar, { name: 'Palm UI', fallback: 'X' }), />X</);
});
test('avatar group limits visible items and names overflow accessibly', async () => {
  const items = [{ id: 1, name: 'One' }, { id: 2, name: 'Two' }, { id: 3, name: 'Three' }];
  const html = await render(AvatarGroup, { items, max: 1, label: 'Members', moreLabel: count => 'More ' + count });
  assert.match(html, /aria-label="Members"/);
  assert.match(html, /aria-label="More 2\. Two, Three"/);
  assert.match(html, />\+2</);
  assert.doesNotMatch(html, /aria-label="Two"/);
  assert.match(await render(AvatarGroup, { items, max: -1 }), />\+3</);
});
test('badge uses the shared tone class and escapes ordinary text content', async () => {
  const html = await render(Badge, { tone: 'green' }, { default: () => '<safe>' });
  assert.match(html, /palm-ui-badge--tone/);
  assert.match(html, /palm-ui-tone--green/);
  assert.match(html, /&lt;safe&gt;/);
});
test('progress clamps invalid bounds and removes determinate semantics when unknown', async () => {
  const bounded = await render(Progress, { value: 150, max: 100, buffer: 40, showValue: true });
  assert.match(bounded, /aria-valuemax="100"/);
  assert.match(bounded, /aria-valuenow="100"/);
  assert.match(bounded, /--palm-ui-progress-buffer:1/);
  assert.match(bounded, />100%</);
  const unknown = await render(Progress, { value: Number.NaN, max: -1, buffer: 20 });
  assert.match(unknown, /aria-valuemax="100"/);
  assert.doesNotMatch(unknown, /aria-valuenow=/);
  assert.match(unknown, /data-indeterminate/);
  assert.doesNotMatch(unknown, /palm-ui-progress__buffer/);
});
test('segmented progress bounds the rendered segment count', async () => {
  const html = await render(Progress, { variant: 'segmented', segments: 999, value: 50 });
  assert.equal((html.match(/class="palm-ui-progress__segment"/g) ?? []).length, 40);
  assert.equal((html.match(/data-filled/g) ?? []).length, 20);
});
test('spinner normalizes invalid delay and speed and never starts server timers', async () => {
  const immediate = await render(Spinner, { active: true, delay: Infinity, speed: Number.MIN_VALUE, label: 'Loading' });
  assert.match(immediate, /role="status"/);
  assert.match(immediate, /aria-label="Loading"/);
  assert.match(immediate, /--palm-ui-spinner-duration:1s/);
  assert.doesNotMatch(await render(Spinner, { active: true, delay: 500 }), /role="status"/);
  assert.doesNotMatch(await render(Spinner, { active: false }), /role="status"/);
});

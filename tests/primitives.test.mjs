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
  const arc = await render(Spinner, { variant: 'sweeping-arc' });
  assert.match(arc, /data-variant="sweeping-arc"/);
  assert.match(arc, /palm-ui-spinner__arc/);
  assert.doesNotMatch(arc, /palm-ui-spinner__track/);
});

test('button preserves native semantics, slot state and the visual loading contract', async () => {
  const { Button, IconButton } = await import('@palmui/vue-primitives');
  const html = await render(Button, { loading: true, type: 'submit', variant: 'text', effect: 'underline-from-center' }, {
    default: ({ loading, disabled }) => loading && disabled ? 'Working' : 'Unexpected',
    leading: () => 'Icon',
  });
  assert.match(html, /<button[^>]+type="submit"/);
  assert.match(html, /\sdisabled(?:[\s=>])/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /data-effect="underline-from-center"/);
  assert.match(html, /palm-ui-button__loader/);
  assert.match(html, /Working/);
  assert.match(html, /palm-ui-button__icon" aria-hidden="true"/);
  assert.doesNotMatch(html, /Unexpected/);
  const icon = await render(IconButton, { label: 'Close', ariaDisabled: true }, { default: () => '×' });
  assert.match(icon, /aria-label="Close"/);
  assert.match(icon, /aria-disabled="true"/);
  assert.match(icon, /palm-ui-button--icon/);
  assert.doesNotMatch(icon, /\sdisabled(?:[\s=>])/);
});
test('button variants resolve underline effects and tonal priority consistently', async () => {
  const { Button, buttonEffects, iconButtonEffects, isUnderlineButtonEffect } = await import('@palmui/vue-primitives');
  const aggregate = await import('@palmui/vue');
  assert.equal(aggregate.Button, Button);
  assert.ok(buttonEffects.includes('radial-fill'));
  assert.ok(!iconButtonEffects.includes('radial-fill'));
  for (const effect of ['inset-to-outline', 'shadow-press', 'radial-fill', 'scale-fill', 'soft-shadow-lift', 'hard-shadow-lift', 'shadow-pulse']) {
    assert.ok(buttonEffects.includes(effect));
    assert.ok((await render(Button, { effect })).includes(`data-effect="${effect}"`));
  }
  for (const legacy of ['volt', 'phenomenon', 'brutalist', 'bloom', 'shadow-grow', 'hard-shadow', 'pulse', 'fill-x', 'fill-y', 'underline-left', 'underline-right', 'underline-center', 'border-draw']) assert.ok(!buttonEffects.includes(legacy));
  assert.equal(isUnderlineButtonEffect('underline-from-left'), true);
  assert.equal(isUnderlineButtonEffect(null), false);
  assert.doesNotMatch(await render(Button, { variant: 'primary', effect: 'underline-from-left' }), /data-effect=/);
  const toned = await render(Button, { variant: 'text', tone: 'blue', effect: 'underline-from-left' });
  assert.match(toned, /palm-ui-tone--blue/);
  assert.doesNotMatch(toned, /data-effect=/);
});
test('breadcrumb emits semantic list, current page and decorative separator; router href is preserved', async () => {
  const { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbEllipsis } = await import('@palmui/vue-primitives');
  const Router = { inheritAttrs: false, setup(_props, { attrs, slots }) { return () => h('a', { href: '/resolved', ...attrs }, slots.default?.()); } };
  const html = await render(Breadcrumb, { label: 'Location' }, { default: () => h(BreadcrumbList, {}, { default: () => [
    h(BreadcrumbItem, {}, { default: () => h(BreadcrumbLink, { as: Router }, { default: () => 'Home' }) }),
    h(BreadcrumbSeparator, {}, { default: () => '/' }),
    h(BreadcrumbItem, {}, { default: () => h(BreadcrumbEllipsis) }),
    h(BreadcrumbItem, {}, { default: () => h(BreadcrumbPage, {}, { default: () => 'Current' }) }),
  ] }) });
  assert.match(html, /<nav[^>]+aria-label="Location"/);
  assert.match(html, /<ol[^>]+palm-ui-breadcrumb-list/);
  assert.match(html, /href="\/resolved"/);
  assert.match(html, /aria-current="page"/);
  assert.match(html, /role="presentation" aria-hidden="true"/);
  assert.match(html, /palm-ui-breadcrumb-ellipsis" aria-hidden="true"/);
});

test('native selection primitives retain SSR form and accessibility contracts', async () => {
  const { Checkbox, Radio, Switch } = await import('@palmui/vue-primitives');
  const aggregate = await import('@palmui/vue');
  assert.equal(aggregate.Checkbox, Checkbox);
  assert.equal(aggregate.Radio, Radio);
  assert.equal(aggregate.Switch, Switch);
  const checkbox = await render(Checkbox, { label: 'Agree', modelValue: true, form: 'settings', name: 'agree', variant: 'bounce' });
  assert.match(checkbox, /type="checkbox"/);
  assert.match(checkbox, /form="settings"/);
  assert.match(checkbox, /data-variant="bounce"/);
  const radio = await render(Radio, { label: 'Email', modelValue: 'email', name: 'channel', value: 'email' });
  assert.match(radio, /type="radio"/);
  assert.match(radio, /name="channel"/);
  const toggle = await render(Switch, { label: 'Notify', name: 'notify', id: 'notify-input', 'aria-describedby': 'hint' });
  assert.match(toggle, /<input[^>]+role="switch"/);
  assert.match(toggle, /<input[^>]+id="notify-input"/);
  assert.match(toggle, /<input[^>]+aria-describedby="hint"/);
});

 test('avatar variants share the canonical cards contract', async () => {
  const cards = await import('@palmui/cards')
  assert.equal(avatarSizes, cards.avatarSizes)
  assert.equal(avatarShapes, cards.avatarShapes)
  assert.equal(avatarGroupLayouts, cards.avatarGroupLayouts)
  const props = { name: 'A\u0301da Lovelace' }
  assert.ok((await render(Avatar, props)).includes('>' + cards.avatarInitials(props.name) + '<'))
});

// The independently published CSS module and the Vue public registry must agree exactly.
test('all public button effect names match the shared CSS contract', async () => {
  const { readFileSync } = await import('node:fs');
  const { buttonEffects, iconButtonEffects, underlineButtonEffects } = await import('@palmui/vue-primitives');
  const css = readFileSync(new URL(import.meta.resolve('@palmui/styles/button-effects.css')), 'utf8');
  const selectors = [...new Set([...css.matchAll(/\[data-effect="([^"]+)"\]/g)].map(match => match[1]))].sort();
  assert.deepEqual(selectors, [...buttonEffects].sort());
  assert.equal(new Set(buttonEffects).size, buttonEffects.length);
  assert.deepEqual([...iconButtonEffects, 'radial-fill', ...underlineButtonEffects].sort(), [...buttonEffects].sort());
});

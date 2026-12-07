import test from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Dialog, Drawer, ModalProvider, createModalService, useModal } from '@palmui/vue-modal';
import { Dialog as AggregateDialog } from '@palmui/vue';

test('aggregate exports the independently packaged modal adapter', () => {
  assert.equal(Dialog, AggregateDialog);
});
test('SSR never enters native top layer and renders the lazy panel only when requested', async () => {
  const closed = await renderToString(createSSRApp({ render: () => h(Dialog, { title: 'Settings' }, { default: () => 'Content' }) }));
  assert.match(closed, /<dialog[^>]+data-state="closed"/);
  assert.doesNotMatch(closed, /palm-ui-dialog__panel|\sopen(?:[\s=>])/);
  const open = await renderToString(createSSRApp({ render: () => h(Dialog, { title: 'Settings', modelValue: true }, { default: () => 'Content' }) }));
  assert.match(open, /palm-ui-dialog__panel/);
  assert.match(open, /Settings/);
  assert.match(open, /Content/);
  assert.doesNotMatch(open, /\sopen(?:[\s=>])/);
});
test('Drawer SSR reuses native dialog markup and defaults to right', async () => {
  const html = await renderToString(createSSRApp({ render: () => h(Drawer, { modelValue: true, title: 'Drawer' }) }));
  assert.match(html, /palm-ui-dialog--drawer/);
  assert.match(html, /data-side="right"/);
});
test('explicit accessible name takes precedence over automatic title association', async () => {
  const html = await renderToString(createSSRApp({ render: () => h(Dialog, { title: 'Settings', modelValue: true, 'aria-label': 'Explicit' }) }));
  assert.match(html, /aria-label="Explicit"/);
  assert.doesNotMatch(html, /aria-labelledby=/);
});
test('SSR service content is escaped and host ownership is not acquired on the server', async () => {
  const service = createModalService();
  const handle = service.open({ title: 'SSR', content: '<img src=x>' });
  const Child = { setup() { assert.equal(useModal(), service); return () => h('span', 'child'); } };
  const html = await renderToString(createSSRApp({ render: () => h(ModalProvider, { service }, { default: () => h(Child) }) }));
  assert.match(html, /&lt;img src=x&gt;/);
  assert.doesNotMatch(html, /<img src=x>/);
  const release = service.host();
  release();
  assert.equal((await handle.closed).reason, 'dispose');
});

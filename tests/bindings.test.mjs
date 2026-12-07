import test from 'node:test';
import assert from 'node:assert/strict';
import { effectScope, isReadonly, createRenderer, createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { createStore } from '@palmui/core';
import { useStoreSnapshot } from '@palmui/vue-core';
import { useStoreSnapshot as aggregateUseStoreSnapshot } from '@palmui/vue';

test('workspace aggregate re-exports the same public binding', () => {
  assert.equal(aggregateUseStoreSnapshot, useStoreSnapshot);
});
test('outside an active Vue scope the binding refuses to subscribe', () => {
  let subscribed = false;
  const store = { getSnapshot: () => 1, subscribe: () => { subscribed = true; return () => {}; } };
  assert.throws(() => useStoreSnapshot(store), /active Vue effect scope/);
  assert.equal(subscribed, false);
});
test('external snapshots keep their exact identity and are readonly through the Vue binding', () => {
  const first = { count: 0 };
  const store = createStore(first);
  const scope = effectScope();
  const state = scope.run(() => useStoreSnapshot(store));
  assert.equal(isReadonly(state), true);
  assert.equal(state.value, first);
  const next = { count: 1 };
  store.setSnapshot(next);
  assert.equal(state.value, next);
  scope.stop();
  store.setSnapshot({ count: 2 });
  assert.equal(state.value, next);
});
test('subscription handoff reads a change that occurs during subscription and cleans up once', () => {
  let current = 0, releases = 0, listener;
  const store = {
    getSnapshot: () => current,
    subscribe(fn) { listener = fn; current = 1; return () => { releases++; }; },
  };
  const scope = effectScope();
  const state = scope.run(() => useStoreSnapshot(store));
  assert.equal(state.value, 1);
  current = 2; listener();
  assert.equal(state.value, 2);
  scope.stop(); scope.stop();
  current = 3; listener();
  assert.equal(state.value, 2);
  assert.equal(releases, 1);
});
test('SSR reads the initial snapshot without subscribing to an external store', async () => {
  let subscriptions = 0;
  const store = { getSnapshot: () => ({ count: 4 }), subscribe: () => { subscriptions++; return () => {}; } };
  const app = createSSRApp({ setup() { const state = useStoreSnapshot(store); return () => h('span', String(state.value.count)); } });
  assert.equal(await renderToString(app), '<span>4</span>');
  assert.equal(subscriptions, 0);
});
test('component mount connects and unmount releases the external subscription', async () => {
  const node = (tag, text = '') => ({ tag, text, children: [], parent: null });
  const remove = child => {
    if (!child.parent) return;
    const siblings = child.parent.children;
    siblings.splice(siblings.indexOf(child), 1);
    child.parent = null;
  };
  const renderer = createRenderer({
    createElement: tag => node(tag),
    createText: text => node('#text', text),
    createComment: text => node('#comment', text),
    setText: (el, text) => { el.text = text; },
    setElementText: (el, text) => { el.text = text; el.children = []; },
    parentNode: el => el.parent,
    nextSibling: el => el.parent?.children[el.parent.children.indexOf(el) + 1] ?? null,
    insert: (child, parent, anchor = null) => { remove(child); child.parent = parent; const index = anchor ? parent.children.indexOf(anchor) : -1; if (index < 0) parent.children.push(child); else parent.children.splice(index, 0, child); },
    remove,
    patchProp: () => {},
  });
  const store = createStore(0);
  let connections = 0, releases = 0;
  const external = { getSnapshot: store.getSnapshot, subscribe(listener) { connections++; const stop = store.subscribe(listener); return () => { releases++; stop(); }; } };
  const root = node('root');
  const app = renderer.createApp({ setup() { const state = useStoreSnapshot(external); assert.equal(connections, 0); return () => h('span', String(state.value)); } });
  app.mount(root);
  assert.equal(connections, 1);
  assert.equal(root.children[0].text, '0');
  store.setSnapshot(3);
  await nextTick();
  assert.equal(root.children[0].text, '3');
  app.unmount();
  assert.equal(releases, 1);
  assert.equal(root.children.length, 0);
});
test('a failed post-subscription snapshot read releases the newly created subscription', () => {
  const error = new Error('read failed');
  let reads = 0, releases = 0;
  const scope = effectScope();
  const store = { getSnapshot() { if (++reads > 1) throw error; return 0; }, subscribe() { return () => { releases++; }; } };
  assert.throws(() => scope.run(() => useStoreSnapshot(store)), e => e === error);
  scope.stop();
  assert.equal(releases, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { effectScope, isReadonly, createRenderer, createSSRApp, h, nextTick, shallowRef, watchEffect } from 'vue';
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

test('ref-shaped snapshots stay opaque and independent consumers release only their own subscription',()=>{
 const first=shallowRef({count:0}),second=shallowRef({count:1});
 let current=first,connections=0,releases=0,reads=0;
 const listeners=new Set();
 const store={getSnapshot(){reads++;return current},subscribe(listener){connections++;listeners.add(listener);return ()=>{releases++;listeners.delete(listener)}}};
 const a=effectScope(),b=effectScope();
 const seenA=[],seenB=[];
 try{
  const left=a.run(()=>{const state=useStoreSnapshot(store);watchEffect(()=>seenA.push(state.value),{flush:'sync'});return state});
  const right=b.run(()=>{const state=useStoreSnapshot(store);watchEffect(()=>seenB.push(state.value),{flush:'sync'});return state});
  assert.equal(left.value,first);assert.equal(right.value,first);assert.equal(connections,2);assert.equal(listeners.size,2);
  first.value={count:99};
  assert.deepEqual(seenA,[first]);assert.deepEqual(seenB,[first]);
  for(const listener of listeners)listener();
  assert.deepEqual(seenA,[first]);assert.deepEqual(seenB,[first]);
  const retired=[...listeners][0];
  a.stop();a.stop();
  assert.equal(releases,1);assert.equal(listeners.size,1);
  current=second;const before=reads;retired();
  assert.equal(reads,before);
  for(const listener of listeners)listener();
  assert.equal(left.value,first);assert.equal(right.value,second);
  assert.deepEqual(seenA,[first]);assert.deepEqual(seenB,[first,second]);
  b.stop();assert.equal(releases,2);assert.equal(listeners.size,0);
 }finally{a.stop();b.stop()}
});
test('a scope disposed during subscription releases the acquired resource without reading again',()=>{
 const scope=effectScope();let reads=0,releases=0,listener;
 const store={getSnapshot(){reads++;return 'initial'},subscribe(fn){listener=fn;scope.stop();return ()=>{releases++}}};
 const state=scope.run(()=>useStoreSnapshot(store));
 assert.equal(state.value,'initial');
 assert.equal(reads,1);assert.equal(releases,1);
 listener();scope.stop();
 assert.equal(reads,1);assert.equal(releases,1);
});
test('connection and rollback errors preserve both original error identities',()=>{
 const scope=effectScope(),failure=new Error('read failed'),cleanup=new Error('release failed');
 let reads=0,releases=0;
 const store={getSnapshot(){if(++reads>1)throw failure;return 0},subscribe(){return ()=>{releases++;throw cleanup}}};
 assert.throws(()=>scope.run(()=>useStoreSnapshot(store)),error=>{
  assert.ok(error instanceof AggregateError);
  assert.deepEqual(error.errors,[failure,cleanup]);return true;
 });
 scope.stop();assert.equal(releases,1);
});

for (const stage of ['initial', 'handoff', 'notification']) {
  test('stopping a scope during the ' + stage + ' snapshot read prevents further publication', () => {
    const snapshots = [{ value: 1 }, { value: 2 }, { value: 3 }];
    const scope = effectScope();
    const stopAt = { initial: 1, handoff: 2, notification: 3 }[stage];
    let reads = 0, subscriptions = 0, releases = 0, notify;
    const store = {
      getSnapshot() {
        const value = snapshots[reads++];
        if (reads === stopAt) scope.stop();
        return value;
      },
      subscribe(listener) {
        subscriptions++;
        notify = listener;
        return () => { releases++; };
      }
    };
    const state = scope.run(() => useStoreSnapshot(store));
    const last = stage === 'notification' ? snapshots[1] : snapshots[0];
    assert.equal(state.value, last);
    if (stage === 'notification') notify();
    assert.equal(state.value, last);
    assert.equal(subscriptions, stage === 'initial' ? 0 : 1);
    assert.equal(releases, subscriptions);
    notify?.();
    scope.stop();
    assert.equal(state.value, last);
    assert.equal(reads, stopAt);
    assert.equal(releases, subscriptions);
  });
}

test('disposal and a throwing handoff read release the subscription exactly once', () => {
  const scope = effectScope(), failure = new Error('stopped during handoff');
  let reads = 0, releases = 0;
  const store = {
    getSnapshot() {
      if (++reads === 1) return 'initial';
      scope.stop();
      throw failure;
    },
    subscribe() { return () => { releases++; }; }
  };
  assert.throws(() => scope.run(() => useStoreSnapshot(store)), error => error === failure);
  scope.stop();
  assert.equal(releases, 1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer, createSSRApp, h, nextTick, shallowRef } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { useMentionInput } from '@palmui/vue-forms';
import { usePalmAudioPlayer } from '@palmui/vue-media';
import { usePalmNotifier } from '@palmui/vue-feedback';
import * as aggregate from '@palmui/vue';

test('engine integrations are stable public exports and do not construct browser engines on SSR', async () => {
  for (const [name, fn] of Object.entries({ useMentionInput, usePalmAudioPlayer, usePalmNotifier })) assert.equal(aggregate[name], fn);
  const fail = () => { assert.fail('constructed on server'); };
  const app = createSSRApp({ setup() {
    assert.equal(useMentionInput(null, fail, {}).value, null);
    assert.equal(usePalmAudioPlayer(null, {}, fail, {}).value, null);
    assert.equal(usePalmNotifier(fail).value, null);
    return () => h('div', 'Safe');
  } });
  assert.equal(await renderToString(app), '<div>Safe</div>');
});

test('Vue owns engine views, keeps raw identities and cleans up on unmount or target replacement', async () => {
  const renderer = createRenderer({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null, patchProp() {},
  });
  const classes = new Set();
  const holder = { classList: { contains: value => classes.has(value), add: value => classes.add(value), remove: value => classes.delete(value) } };
  const target = shallowRef({});
  let mentions = 0, views = 0, notifications = 0;
  let mentionRef, audioRef, notifyRef;
  const mention = { destroy() { mentions++; } };
  const view = { destroy() { views++; } };
  const notifier = { destroy() { notifications++; }, removeAll() {}, simple(){}, success(){}, warning(){}, error(){}, info(){} };
  const app = renderer.createApp({ setup() {
    mentionRef = useMentionInput(target, () => mention, {});
    audioRef = usePalmAudioPlayer(holder, {}, () => view, {});
    notifyRef = usePalmNotifier(() => notifier);
    return () => h('div');
  } });
  app.mount({});
  await nextTick();
  assert.equal(mentionRef.value, mention);
  assert.equal(audioRef.value, view);
  assert.equal(notifyRef.value.instance, notifier);
  target.value = {};
  await nextTick();
  assert.equal(mentions, 1);
  app.unmount();
  assert.deepEqual([mentions, views, notifications], [2, 1, 1]);
  assert.equal(mentionRef.value, null);
  assert.equal(audioRef.value, null);
  assert.equal(notifyRef.value, null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRenderer, createSSRApp, effectScope, h, nextTick, shallowRef } from 'vue';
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

function testRenderer() {
  return createRenderer({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, parentNode: () => null, nextSibling: () => null, patchProp() {},
  });
}

function holder(initial) {
  const classes = new Set(initial);
  return { classes, classList: { contains: value => classes.has(value), add: value => classes.add(value), remove: value => classes.delete(value) } };
}

function testFactoryDisposal(name, useEngine) {
  test(`${name} releases the returned engine if its scope ends during creation`, async () => {
    let instance, destroys = 0;
    const element = holder(['caller']);
    const app = testRenderer().createApp({ setup() {
      const scope = effectScope();
      instance = scope.run(() => useEngine(element, () => {
        scope.stop();
        return { destroy() { destroys++; } };
      }));
      return () => h('div');
    } });
    app.mount({});
    try {
      await nextTick();
      assert.equal(destroys, 1);
      assert.equal(instance.value, null);
      assert.deepEqual([...element.classes], ['caller']);
    } finally { app.unmount(); }
    assert.equal(destroys, 1);
  });
}

testFactoryDisposal('MentionInput', (element, create) => useMentionInput(element, create, {}));
testFactoryDisposal('Audio player view', (element, create) => usePalmAudioPlayer(element, {}, create, {}));
testFactoryDisposal('Notifier', (_, create) => usePalmNotifier(() => ({
  ...create(), removeAll() {}, simple() {}, success() {}, warning() {}, error() {}, info() {},
})));

test('a notifier scope stopped before mount never starts its engine', () => {
  let started = false;
  const app = testRenderer().createApp({ setup() {
    const scope = effectScope();
    scope.run(() => usePalmNotifier(() => {
      started = true;
      return { destroy() {}, removeAll() {}, simple() {}, success() {}, warning() {}, error() {}, info() {} };
    }));
    scope.stop();
    return () => h('div');
  } });
  app.mount({});
  app.unmount();
  assert.equal(started, false);
});

test('Vue owns engine views, keeps raw identities and cleans up on unmount or target replacement', async () => {
  const renderer = testRenderer();
  const a = holder(['caller']), b = holder(['palm-ui-audio-player','caller']);
  const targetA = {}, targetB = {}, target = shallowRef(targetA), audioTarget = shallowRef(a);
  const firstPlayer = { destroy() { assert.fail('caller owns player'); } };
  const secondPlayer = { destroy() { assert.fail('caller owns replacement player'); } };
  const player = shallowRef(firstPlayer);
  const mentionOptions = shallowRef(Object.freeze({ dropdownClass: 'initial' }));
  const audioOptions = shallowRef(Object.freeze({ layout: 'playlist' }));
  const mentions = [], views = [], events = [];
  let mentionRef, audioRef, notifyRef, mounted = false;
  const createMention = (element, options) => {
    const record = { element, options, destroys: 0, destroy() { this.destroys++; events.push(['mention destroy', mentions.indexOf(record)]); } };
    mentions.push(record); events.push(['mention mount', mentions.length - 1]); return record;
  };
  const createView = (element, source, options) => {
    assert.ok(element.classes.has('palm-ui-audio-player'));
    const record = { element, source, options, destroys: 0, destroy() { this.destroys++; events.push(['audio destroy', views.indexOf(record)]); } };
    views.push(record); events.push(['audio mount', views.length - 1]); return record;
  };
  const notifier = { destroy() { events.push(['notify destroy']); }, removeAll() {}, simple(){}, success(){}, warning(){}, error(){}, info(){} };
  const app = renderer.createApp({ setup() {
    mentionRef = useMentionInput(target, createMention, mentionOptions);
    audioRef = usePalmAudioPlayer(audioTarget, player, createView, audioOptions);
    notifyRef = usePalmNotifier(() => { events.push(['notify mount']); return notifier; });
    return () => h('div');
  } });
  try {
    app.mount({}); mounted = true;
    await nextTick();
    assert.equal(mentions.length, 1); assert.equal(views.length, 1);
    assert.equal(mentionRef.value, mentions[0]); assert.equal(mentions[0].element, targetA);
    assert.deepEqual(mentions[0].options, {dropdownClass:'palm-ui-mention-dropdown initial',emitInputOnProgrammaticChange:true});
    assert.equal(audioRef.value, views[0]); assert.equal(views[0].element, a);
    assert.equal(views[0].source, firstPlayer); assert.equal(views[0].options, audioOptions.value);
    assert.equal(notifyRef.value.instance, notifier);

    // Mention options are mount-time configuration; audio options are reactive.
    mentionOptions.value = Object.freeze({ dropdownClass:'replacement',emitInputOnProgrammaticChange:false });
    audioOptions.value = Object.freeze({ layout: 'compact' });
    await nextTick();
    assert.equal(mentions.length, 1); assert.equal(mentionRef.value, mentions[0]);
    assert.equal(views.length, 2); assert.equal(views[0].destroys, 1);
    assert.notEqual(views[1], views[0]); assert.equal(audioRef.value, views[1]);
    assert.equal(views[1].options, audioOptions.value);
    assert.deepEqual(events.filter(([name])=>name.startsWith('audio')), [['audio mount',0],['audio destroy',0],['audio mount',1]]);

    target.value = targetB; player.value = secondPlayer;
    await nextTick();
    assert.equal(mentions.length, 2); assert.equal(mentions[0].destroys, 1);
    assert.equal(mentions[1].element, targetB); assert.deepEqual(mentions[1].options,{dropdownClass:'palm-ui-mention-dropdown replacement',emitInputOnProgrammaticChange:false});
    assert.equal(mentionRef.value, mentions[1]);
    assert.equal(views.length, 3); assert.equal(views[1].destroys, 1);
    assert.equal(views[2].source, secondPlayer); assert.equal(audioRef.value, views[2]);

    target.value = null; audioTarget.value = b;
    await nextTick();
    assert.equal(mentionRef.value, null); assert.equal(mentions[1].destroys, 1);
    assert.equal(views.length, 4); assert.equal(views[2].destroys, 1);
    assert.equal(views[3].element, b); assert.equal(audioRef.value, views[3]);
    assert.deepEqual([...a.classes], ['caller']);
    assert.deepEqual([...b.classes], ['palm-ui-audio-player','caller']);
    target.value = targetA; audioTarget.value = null;
    await nextTick();
    assert.equal(mentions.length, 3); assert.equal(mentionRef.value, mentions[2]);
    assert.equal(mentions[2].element, targetA);
    assert.equal(audioRef.value, null); assert.equal(views[3].destroys, 1);
    app.unmount(); mounted = false;
    assert.deepEqual(mentions.map(record=>record.destroys), [1,1,1]);
    assert.deepEqual(views.map(record=>record.destroys), [1,1,1,1]);
    assert.deepEqual(events.filter(([name])=>name.startsWith('notify')), [['notify mount'],['notify destroy']]);
    assert.equal(mentionRef.value, null); assert.equal(audioRef.value, null); assert.equal(notifyRef.value, null);
    assert.deepEqual([...b.classes], ['palm-ui-audio-player','caller']);

    target.value = targetB; audioTarget.value = a; player.value = firstPlayer;
    await nextTick();
    assert.equal(mentions.length, 3); assert.equal(views.length, 4);
  } finally { if(mounted) app.unmount(); }
});

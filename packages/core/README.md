# @palmui/vue-core

Vue bindings for Palm UI stores and native form lifecycles.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```vue
<script setup lang="ts">
import { onScopeDispose } from 'vue';
import { createStore } from '@palmui/core';
import { useStoreSnapshot } from '@palmui/vue-core';
const store = createStore({ count: 0 });
const state = useStoreSnapshot(store);
onScopeDispose(() => store.destroy());
</script>

<template>
  <button @click="store.setSnapshot({ count: state.count + 1 })">{{ state.count }}</button>
</template>
```

## API

| Export | Contract |
| --- | --- |
| `useStoreSnapshot<T>(store)` | Returns ComputedRef<Readonly<T>> from a ReadableStore<T>; requires an active effect scope. |
| `useFormReset(control, reset, owner?, guard?)` | Calls reset() on native form resets. Control accepts an element, ref or getter; optional owner is a form ID, ref or getter. A guard provides a reactive `state()` tuple and `restore()` to preserve model or draft changes after the reset event. |
| `useRadioGroupChange(control, reconcile)` | Reconciles a native radio group after change events. Control accepts an input, ref or getter. |

Snapshots preserve identity without deep proxying. Component subscriptions begin on mount; standalone effect scopes subscribe immediately. SSR reads the initial snapshot. Scope disposal releases subscriptions and listeners but does not destroy caller-owned stores.

Native reset subscriptions follow connected moves between DOM roots after mutation delivery. For a new root and different form owner, let mutation delivery finish before calling reset. Remount after reattaching a previously detached subtree when immediate reset synchronization is required. A known form moved with its control can be reset synchronously.

**Reference:** [Native API](https://github.com/palmui/core)

License: UNLICENSED.

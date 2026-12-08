# @palmui/vue-modal

Dialogs, drawers and programmatic modal services for Vue.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/modal/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Dialog } from '@palmui/vue-modal';
const open = ref(false);
</script>

<template>
  <button @click="open = true">Settings</button>
  <Dialog v-model="open" title="Settings">
    <template #default="{ close }">
      <input aria-label="Name">
      <button @click="close()">Cancel</button>
    </template>
  </Dialog>
</template>
```

## API

- Dialog: title, description, width, compact, closeOnBackdrop, closeOnEsc, persistent, lockScroll, focusTrap, returnFocus, initialFocus, keepMounted, closeLabel, beforeClose. Drawer uses side and size instead of width.
- Default/footer slots receive close; header receives close, title and titleId.
- Events: open, after-open, close, after-close, close-prevented, close-error.
- Exposed: open(), close(), requestClose(), toggle() return Promise<boolean>; focus() is synchronous; isOpen is readonly.

Without v-model the component owns state; otherwise the parent is authoritative. Guarded closure resolves on acceptance rather than animation completion. Native closure ignored by a parent reopens; ancestor closure cannot preserve an open nested modal inside the closed subtree.

## Modal service

```vue
<script setup lang="ts">
import { ModalProvider, createModalService } from '@palmui/vue-modal';
const modals = createModalService();
</script>

<template>
  <ModalProvider :service="modals">
    <button @click="modals.open({ title: 'Information', content: 'Hello' })">Open</button>
  </ModalProvider>
</template>
```

Use useModal() in descendants and useModalContext() for close(value)/cancel in rendered content. The service supports handles, results, closeAll, updates and disposal. A provider acquires one host on client mount and releases it on unmount. Use one service per application/request; no host is acquired during SSR.

**Reference:** [modal](https://github.com/palmui/palmui.github.io/blob/main/docs/components/modal.md) · [drawer](https://github.com/palmui/palmui.github.io/blob/main/docs/components/drawer.md) · [Native API](https://github.com/palmui/modal)

License: UNLICENSED. See [third-party notices](./THIRD_PARTY_NOTICES.md).

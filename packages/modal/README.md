# @palmui/vue-modal

A Vue 3 adapter to the independent `@palmui/modal` library. Import its styles once in the application entry:
```ts
import '@palmui/tokens/palm.css';
import '@palmui/modal/styles.css';
```

```vue
<script setup lang="ts">
import { shallowRef } from 'vue';
import { Dialog } from '@palmui/vue-modal';
const open = shallowRef(false);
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

Props: title, description, width, compact, closeOnBackdrop, closeOnEsc, persistent, lockScroll, focusTrap, returnFocus, initialFocus, keepMounted, closeLabel, beforeClose. Drawer adds side and size instead of width. Native accessible labels and attributes are forwarded except native open, owned by the controller. Slots: default/footer receive close; header receives close, title and titleId. Events: open, after-open, close, after-close, close-prevented, close-error.

Without a model binding, the component owns state. With a binding the parent is authoritative; ignored updates do not optimistically change presentation. Exposed open/close/requestClose/toggle return Promise<boolean>; focus is synchronous, isOpen readonly. Guarded closure resolves on acceptance; after-close is emitted when presentation ends. The native binding handles focus/keyboard, scroll lock, animation and nested layers. Native closure ignored by the parent reopens; ancestor closure cannot retain a nested modal in a closed subtree.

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

Use useModal in descendants; useModalContext in a programmatically rendered component for close(value)/cancel. The independent service owns entries and results, supports closeAll, updates and disposal. A provider acquires one host at client mount and releases on unmount. It does not acquire a host during SSR; use one service per application/request.

All CSS comes from the Vanilla package. The package is not yet published on npm.

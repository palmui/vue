# @palmui/vue-disclosure

Accordion, collapsible panels and a two-panel swap control.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/disclosure/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Accordion } from '@palmui/vue-disclosure';
const open = ref<readonly string[]>([]);
const items = [{ value: 'details', label: 'Details', content: 'More information' }];
</script>

<template>
  <Accordion v-model="open" :items="items" />
</template>
```

## API

| Component | Models and props | Slots |
| --- | --- | --- |
| Accordion | v-model: readonly string[], default []; items: value, label, content?, disabled?; variant: default/divided/plus/circular; indicator: chevron/plus; headingLevel: 1–6 (3); multiple: false; animate: true. | trigger, item: { item, open } |
| Collapsible | v-model:open: boolean or undefined; label, defaultOpen, disabled, animate, indicator, headingLevel. | default, trigger: { open } |
| SwapPanel | v-model:swapped: boolean (false); label, disabled (false), animate (true). | first, second |

SwapPanel preserves panel nodes when their visual order changes. The model describes ordering, not replacement of panel state.

**Reference:** [disclosure](https://github.com/palmui/palmui.github.io/blob/main/docs/components/disclosure.md) · [swap-panel](https://github.com/palmui/palmui.github.io/blob/main/docs/components/swap-panel.md) · [Native API](https://github.com/palmui/disclosure)

License: UNLICENSED.

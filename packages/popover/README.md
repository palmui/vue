# @palmui/vue-popover

Anchored popovers, dropdown menus, tooltips and link previews.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/popover/styles.css';
```

```vue
<script setup lang="ts">
import { vTooltip } from '@palmui/vue-popover';
</script>

<template>
  <button v-tooltip="'Save changes'">Save</button>
</template>
```

## API overview

- Popover: anchored surface and trigger/content slots.
- DropdownMenu: grouped actions and menu navigation; vDropdownMenu provides directive integration.
- Tooltip and vTooltip: hover/focus descriptions. Directive values accept a string or native tooltip options.
- Link: styled anchor with optional local preview; preview does not fetch remote page content.
- useAnchoredPopover and disableLeavingControl: reusable positioning and interaction helpers. linkPreviewLabels provides localized labels.

Use the Vue wrappers for reactive state and slot content.

**Reference:** [popover](https://github.com/palmui/palmui.github.io/blob/main/docs/components/popover.md) · [dropdown-menu](https://github.com/palmui/palmui.github.io/blob/main/docs/components/dropdown-menu.md) · [link](https://github.com/palmui/palmui.github.io/blob/main/docs/components/link.md) · [Native API](https://github.com/palmui/popover)

License: UNLICENSED.

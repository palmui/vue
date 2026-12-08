# @palmui/vue-color-picker

Vue color field with opacity controls, a themed popover and explicit apply/remove.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/popover/dropdown-menu.css';
import '@palmui/color-picker/styles.css';
```

Install the compatible @shelamkoff/color-picker 1.0.0 engine documented by [Palm UI Color Picker](https://github.com/palmui/color-picker).

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { ColorPicker } from '@palmui/vue-color-picker';
const color = ref<string | null>('#336699');
</script>

<template>
  <ColorPicker v-model="color" label="Accent" clearable />
</template>
```

## API

- v-model: normalized color string or null. Color changes are applied explicitly; clearing selects null.
- label: optional string.
- appearance: subtle, filled (default), transparent, transparent-strong, borderless, borderless-raised.
- size: sm, md, lg; radius: soft, sharp, smooth, rounded.
- clearable, disabled, readonly: boolean, default false.
- locale: en (default) or ru.

The exported ColorPickerProps type uses the same presentation contract as the native package.

**Reference:** [color-picker](https://github.com/palmui/palmui.github.io/blob/main/docs/components/color-picker.md) · [Native API](https://github.com/palmui/color-picker)

License: UNLICENSED.

# @palmui/vue-choice

Choice chips, numeric ratings, tone selection and a horizontally scrollable category picker.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/choice/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { CategoryPicker } from '@palmui/vue-choice';
const value = ref<string | number | null>(null);
const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
</script>

<template>
  <CategoryPicker v-model="value" :options="options" label="Category" />
</template>
```

## API

| Component | Contract |
| --- | --- |
| ChoiceChips | Required options and label; mode single/multiple, variant solid/soft/outline, disabled, animate. Model: string, number, readonly array of either, or null. Icon slot receives option and selected. |
| RatingPicker | Model: number or null. Compact 1–10 or NPS 0–10; label, disabled, bordered, minLabel, maxLabel. |
| TonePicker | Model: tone or null. label, options, disabled, readonly. DEFAULT_TONE_OPTIONS includes null, white, blue, accent, green, yellow and red. |
| CategoryPicker | Model: scalar choice value or null. Required options and label, disabled, scrollLabels (left/right). |

Choice options use a value and label, optionally disabled; chip options may include an icon.

**Reference:** [choice-chips](https://github.com/palmui/palmui.github.io/blob/main/docs/components/choice-chips.md) · [rating-picker](https://github.com/palmui/palmui.github.io/blob/main/docs/components/rating-picker.md) · [tone-picker](https://github.com/palmui/palmui.github.io/blob/main/docs/components/tone-picker.md) · [category-picker](https://github.com/palmui/palmui.github.io/blob/main/docs/components/category-picker.md) · [Native API](https://github.com/palmui/choice)

License: UNLICENSED.

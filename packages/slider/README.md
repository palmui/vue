# @palmui/vue-slider

Single-value and multi-thumb sliders with elastic and track presentations.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

For a source build, use [the Slider revision tested with this adapter](https://github.com/palmui/slider/commit/da12d78e8916b871da6e080e2910fe29a0f250eb) or a compatible build. The track presentation uses `createTrackLayout`, `trackThumbHit` and the matching stylesheet from the same package.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/slider/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Slider } from '@palmui/vue-slider';
const value = ref(40);
</script>

<template>
  <Slider v-model="value" variant="track" :min="0" :max="100" :step="5" />
</template>
```

## API

- v-model: number or readonly number[]; defaultValue for uncontrolled initialization. Array and vertical configurations use the track presentation.
- Range: min, max, step, minStepsBetweenThumbs.
- Presentation: variant (elastic/track), orientation (horizontal/vertical), inverted, size, tone, color, marks (boolean or numeric/labelled marks), showMarkLabels, showValue, showValueLabel.
- Labels and formatting: label, hint, error, formatValue, formatValueLabel, locale, formatOptions, thumbLabels.
- Form and state: name, form, disabled, readonly, required, invalid.
- Event: commit(value), in addition to the model update.

The native range engine supplies step snapping, clamping and multi-thumb constraints.

If a track formatter throws, the affected presentation falls back to numeric labels, the original error is reported through Vue's error handling, and an active gesture is retired. A failed formatting update does not emit a successful commit. The component can recover when the formatter succeeds again.

**Reference:** [slider](https://github.com/palmui/palmui.github.io/blob/main/docs/components/slider.md) · [Native API](https://github.com/palmui/slider)

License: UNLICENSED.

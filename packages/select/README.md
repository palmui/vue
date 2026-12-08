# @palmui/vue-select

Searchable single/multiple selects, cascading options, country and time-zone selection.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/forms/styles.css';
import '@palmui/popover/styles.css';
import '@palmui/select/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Select } from '@palmui/vue-select';
const value = ref<string | null>(null);
const options = [{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }];
</script>

<template>
  <Select v-model="value" :options="options" searchable />
</template>
```

## API overview

Select accepts modelValue (default null), options, labelKey/valueKey/disabledKey (label/value/disabled by default), multiple, searchable, variant (default/typeahead), cascade, cascadeOptions, cascadeConfig, clearable, disabled, virtual and debounceMs (300 by default). Supports async options/search, option grouping and selection slots.

Events: update:modelValue, change(value), search(query), open and close. Exposed: open(), close(), clear() and focus().

Additional components: SelectOption, SelectGroup, SelectCascadePanel, CountrySelect and TimeZoneSelect. Helpers: useClickOutside, useSelectPopup, CASCADE_DEFAULTS and phoneFlag. Country flags are shipped as package-relative SVG assets; time-zone labels depend on Intl support. To keep flags external when bundling an application with Vite, set `build.assetsInlineLimit` to `(path) => /[/\\]flags[/\\][a-z]{2}\.svg$/i.test(path) ? false : undefined`.

**Reference:** [select](https://github.com/palmui/palmui.github.io/blob/main/docs/components/select.md) · [typeahead-select](https://github.com/palmui/palmui.github.io/blob/main/docs/components/typeahead-select.md) · [country-select](https://github.com/palmui/palmui.github.io/blob/main/docs/components/country-select.md) · [time-zone-select](https://github.com/palmui/palmui.github.io/blob/main/docs/components/time-zone-select.md) · [Native API](https://github.com/palmui/select)

License: UNLICENSED.

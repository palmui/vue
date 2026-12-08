# @palmui/vue-filters

Typed DataFilters editor for conditions, field facets, nested groups and saved views.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/forms/styles.css';
import '@palmui/select/styles.css';
import '@palmui/popover/styles.css';
import '@palmui/modal/styles.css';
import '@palmui/filters/styles.css';
```

Also load @shelamkoff/date-picker/style.css and install the compatible calendar engine (see [Palm UI Filters](https://github.com/palmui/filters)).

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { DataFilters, emptyFilter, type FilterExpression, type FilterField } from '@palmui/vue-filters';
const filter = ref<FilterExpression>(emptyFilter());
const fields: FilterField[] = [{ id: 'name', label: 'Name', type: 'text' }];
</script>

<template>
  <DataFilters v-model="filter" :fields="fields" apply-mode="apply"
    @apply="value => console.log(value)" />
</template>
```

## API

Required fields describe the schema. The model is a FilterExpression (default emptyFilter()). Options: variant conditions/fields (conditions), applyMode instant/apply (instant), size, radius, tone, allowOr, allowGroups, responsive, disabled, loading, resultCount, maxChips, locale, views, labels and operatorLabels.

Events: apply(filter), select-view(view or null), plus model updates. The `value` slot receives field, operator, value, disabled and setValue(value). Controlled rejections reconcile to the authoritative model. The application owns remote search, saved views and server authorization.

Other exports: compileFilter, emptyFilter, filterOperators, parseFilter, serializeFilter, defaultFilterLabels and defaultFilterOperatorLabels. See the native model contract for validation, input limits and predicate behavior.

**Reference:** [data-filters](https://github.com/palmui/palmui.github.io/blob/main/docs/components/data-filters.md) · [Native API](https://github.com/palmui/filters)

License: UNLICENSED.

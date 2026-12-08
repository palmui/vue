# @palmui/vue

Aggregate entry point for the Palm UI Vue component families and composables.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
```

```vue
<script setup lang="ts">
import { Button } from '@palmui/vue';
</script>

<template>
  <Button variant="primary">Save</Button>
</template>
```

Import the independent stylesheet for each component family you use; CSS is not supplied by the aggregate entry point. For smaller integrations choose an individual adapter package.

See the [package catalog and CSS requirements](https://github.com/palmui/vue#packages), rather than duplicating the component reference here.

**Reference:** [Interactive gallery](https://palmui.github.io/) · [Component guides](https://github.com/palmui/palmui.github.io/tree/main/docs/components)

License: UNLICENSED.

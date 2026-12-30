# @palmui/vue-navigation

Navigation menus, tabs, pagination and tree views with controlled selection and keyboard interaction.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/navigation/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { Pagination } from '@palmui/vue-navigation';
const page = ref(1);
</script>

<template>
  <Pagination v-model="page" :total="20" />
</template>
```

For TreeView search, also import `@palmui/forms/styles.css`. Set `labels.search`, `labels.clearSearch` and `labels.noResults` to localize the search field, clear button and empty search result. For NavMenu popovers and the mobile Drawer, load `@palmui/popover/styles.css` and `@palmui/modal/styles.css` as applicable.

For a navigation-only entry point, import `NavMenu` and `NavMenuPanel` from `@palmui/vue-navigation/nav-menu`. This avoids loading the TreeView search and form adapters; the root exports remain identical.

## API overview

| Export | Contract |
| --- | --- |
| NavMenu, NavMenuPanel | Responsive navigation menu and panel content. |
| Tabs | Tab selection and content slots. |
| Pagination | total, modelValue/defaultPage, variant (numbered/compact), animated, disabled, showPrevious, showNext, hrefForPage and localized labels. |
| TreeView | Nested items, selection, expansion, filtering and optional async child loading. |

TreeView defaults to single selection: the effective selection is the first key in `selectedKeys` or `defaultSelectedKeys` that is known to the loaded tree, in caller order. Pending keys can become known after lazy loading. Programmatic normalization does not mutate the supplied model or emit an update. Multiple selection retains its existing ordered, unique keys, including pending keys.

Lazy tree loaders receive an abort signal. Replacing the items or loader invalidates the load cache; duplicate IDs are rejected. Filtering covers loaded nodes.

**Reference:** [nav-menu](https://github.com/palmui/palmui.github.io/blob/main/docs/components/nav-menu.md) · [tabs](https://github.com/palmui/palmui.github.io/blob/main/docs/components/tabs.md) · [pagination](https://github.com/palmui/palmui.github.io/blob/main/docs/components/pagination.md) · [tree-view](https://github.com/palmui/palmui.github.io/blob/main/docs/components/tree-view.md) · [Native API](https://github.com/palmui/navigation)

License: UNLICENSED.

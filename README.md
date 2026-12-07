# Palm UI for Vue

A single Vue 3.5+ npm workspace with independently publishable adapters and an aggregate entry point.

- `packages/core` / `@palmui/vue-core`: scoped bindings for framework-independent controllers.
- `packages/modal` / `@palmui/vue-modal`: Dialog, Drawer, ModalProvider and content context, backed by the independent `@palmui/modal`.
- `packages/primitives` / `@palmui/vue-primitives`: Avatar, AvatarGroup, Badge, Progress, Spinner, Button, IconButton and Breadcrumb components, with shared token-driven CSS.
- `packages/vue` / `@palmui/vue`: aggregate entry point.

The Vanilla package owns behavior, state, types and DOM integration independent of Vue. Vue owns rendering, props, emits, slots, dependency injection and scoped subscriptions. Do not duplicate component algorithms or CSS. Vue is always external and a peer dependency.

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/modal/styles.css';
import { Dialog, Drawer, ModalProvider, createModalService } from '@palmui/vue';
```

See [modal package documentation](packages/modal/README.md) for controlled state, events and service usage.

Before npm publication, build and pack `palmui/core`, `palmui/tokens`, `palmui/styles` and `palmui/modal`, then install those tarballs in the workspace with `npm install --ignore-scripts --no-save /path/to/*.tgz` (specify only the four independent packages). CI uses pinned public revisions. Run `npm test` and `npm run test:browser` after installing Chromium.

The store binding preserves snapshot identity; components subscribe at mount, unsubscribe with their scopes, and never subscribe during SSR. Provide matching initial snapshots for hydration. Independent adapter npm releases are pending.

## Forms, popover and select adapters

- `@palmui/vue-forms`: Field, Input, InputGroup, NumberInput and CurrencyInput; independent form algorithms and styles.
- `@palmui/vue-popover`: Popover, DropdownMenu, Tooltip, directives and shared positioning adapter.
- `@palmui/vue-select`: Select, default/alternative/cascade presentation and cancellable independent data loader.

The first extraction preserves existing Vue editing and rendering behavior; remaining framework-specific interaction logic will be migrated in subsequent slices. Build and CI consume pinned archives of the new public packages.

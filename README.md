# Palm UI for Vue

A single Vue 3.5+ npm workspace with independently publishable adapters and an aggregate entry point.

- `packages/core` / `@palmui/vue-core`: reusable Vue bindings for framework-independent controllers.
- `packages/vue` / `@palmui/vue`: aggregate entry point; re-exports available adapters.
- Future component adapters belong in their own workspace packages, for example `packages/modal` / `@palmui/vue-modal`.

The Vanilla package owns behavior, state, types and DOM integration independent of Vue. Vue owns rendering, props, emits, slots, dependency injection and scoped subscriptions. Do not duplicate component algorithms or CSS. Load the published tokens and styles explicitly in the application. No dependency may point from Vanilla to Vue. Vue is always a peer dependency, not bundled.

```ts
import { useStoreSnapshot } from '@palmui/vue-core';
// Within a Vue setup function or an active effect scope:
const snapshot = useStoreSnapshot(controller);
```

The binding does not own/destroy the controller. Snapshot identity is preserved; use immutable replacements. A component subscribes at mount, unsubscribes with its scope, and does not subscribe during SSR. An independent active effect scope subscribes immediately. For hydration, the consumer must provide the same initial snapshot on server and client.

Before npm publication, build and pack `palmui/core`, then install that tarball in this workspace: `npm install --ignore-scripts --no-save /absolute/path/to/palmui-core-0.1.0.tgz`. Run `npm test`. CI uses a pinned public core revision and tests packed packages in an isolated consumer.

The initial workspace intentionally contains no modal or other complex component until its independent Vanilla implementation exists. Publication and open-source licensing are pending.

# @palmui/vue-primitives

Presentation-only Vue 3 components from Palm UI: Avatar, AvatarGroup, Badge, Progress and Spinner. All visual rules are owned by the independent CSS package; no CSS is bundled or duplicated here.

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import { Avatar, AvatarGroup, Badge, Progress, Spinner } from '@palmui/vue-primitives';
```

Individual CSS modules `avatar.css`, `tones.css`, `surface.css`, and `progress.css` can replace the aggregate stylesheet. These components do not need a Vanilla controller: their behavior is presentation state or native image lifecycle. No global mutable state is introduced. Avatar exposes its accessible name while decorative images have empty alt text. Progress uses native ARIA progressbar semantics with a normalized finite maximum and indeterminate state. Spinner delays presentation on the client and releases pending timers when inactive or unmounted.

All prop types and variant constants are exported, and the same components are also re-exported by `@palmui/vue`. Packages are not yet published on npm; workspace CI verifies actual packed exports. Tabler Icons is a dependency, not a copied implementation.

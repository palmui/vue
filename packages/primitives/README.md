# @palmui/vue-primitives

Presentation-only Vue 3 components from Palm UI: Avatar, AvatarGroup, Badge, Progress, Spinner, Button, IconButton and the seven composable Breadcrumb components. All visual rules are owned by the independent CSS package; no CSS is bundled or duplicated here.

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import { Avatar, AvatarGroup, Badge, Progress, Spinner } from '@palmui/vue-primitives';
```

Individual CSS modules `avatar.css`, `tones.css`, `surface.css`, and `progress.css` can replace the aggregate stylesheet. These components do not need a Vanilla controller: their behavior is presentation state or native image lifecycle. No global mutable state is introduced. Avatar exposes its accessible name while decorative images have empty alt text. Progress uses native ARIA progressbar semantics with a normalized finite maximum and indeterminate state. Spinner delays presentation on the client and releases pending timers when inactive or unmounted.

Button and IconButton use the native button element. Loading disables activation while keeping the accessible label and slot layout; `aria-disabled="true"` intentionally leaves the button focusable but suppresses its click and default form action. The exposed `button`, `focus()` and `blur()` remain available. Native attributes are forwarded, and the click event carries the original MouseEvent. Leading/trailing slots are decorative. Effects are shared CSS (`button-effects.css`); import it after `button.css` if not using the aggregate. The underline presets apply only to text buttons without a tone.

Breadcrumb is an LTR composition of native nav/list/link elements. BreadcrumbLink supports router components via `as` and does not forward an absent href. BreadcrumbPage marks the current page; separators and ellipses are decorative. The application owns any collapsed-menu behavior.

All prop types and variant constants are exported, and the same components are also re-exported by `@palmui/vue`. Packages are not yet published on npm; workspace CI verifies actual packed exports. Tabler Icons is a dependency, not a copied implementation.

## Native selection controls

Checkbox, Radio and Switch use native HTML inputs, with shared reset and radio group lifecycle from @palmui/core via @palmui/vue-core. Use a single shared v-model for the members of a Radio group, and a common nonempty name. Native form ownership, required/disabled state and form submission are retained. The controlled model is authoritative after the event settles. Form resets propose the initial model after native dispatch; canceled resets do not change the model. Checkbox retains the outline/bounce variants and the indeterminate property. Styles are provided by `@palmui/styles/selection.css` or the aggregate. Switch class/style continue to customize the label; native form and accessibility attributes are forwarded to its input.

`ProfileCard` composes the shared card and button styles. Load `@palmui/styles/profile-card.css` (included in the aggregate stylesheet). The `saved` model and `contact` event keep application state external.

Progress normalization and Spinner activation timing are owned by @palmui/feedback and shared with its native DOM bindings. Spinner does not schedule server timers and retains its activation delay when only appearance changes.

Button effects are named by motion: `inset-to-outline`, `radial-fill`, `scale-fill`, and `shadow-press`. `soft-shadow-lift` and `hard-shadow-lift` move the button upward with their respective shadow treatments; `shadow-pulse` expands and fades the shadow. The `radial-fill` effect is available only on Button, not IconButton. Spinner's `sweeping-arc` variant animates an arc without a background track. The former reference-derived values are no longer part of the public variant/effect unions.

The `fill-center-x` and `fill-center-y` effects expand from the center along the indicated axis. `underline-from-left`, `underline-from-right` and `underline-from-center` specify the origin, while `border-wipe-right` reveals the outline from left to right.

# @palmui/vue-primitives

Buttons, badges, avatars, progress, spinners, breadcrumbs, selection controls and profile cards.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
```

```vue
<script setup lang="ts">
import { Button, Checkbox } from '@palmui/vue-primitives';
import { ref } from 'vue';
const accepted = ref(false);
</script>

<template>
  <Checkbox v-model="accepted">Accept</Checkbox>
  <Button :disabled="!accepted" variant="primary">Continue</Button>
</template>
```

## API overview

| Components | Consumer contract |
| --- | --- |
| Button, IconButton | variant, size, tone, effect, loading, disabled, ariaDisabled, type; IconButton requires label. Native click payload; exposed button, focus() and blur(). |
| Checkbox, Radio, Switch | Native form controls with v-model. For a radio group, share the model and a nonempty name. |
| Avatar, AvatarGroup | Image/initial presentation and grouped avatars. |
| Badge, Progress, Spinner | Status, progress and loading indicators; spinner timing is client-side. |
| Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbEllipsis | Composable navigation; BreadcrumbLink accepts a router component via as. |
| ProfileCard | Profile information, v-model:saved and contact event. |

Button variants: primary, secondary, outline, ghost, danger, text. Sizes: sm, md, lg. Loading prevents interaction. Leading/trailing slots are decorative. IconButton excludes radial-fill and underline effects. Use exported buttonEffects, iconButtonEffects, underlineButtonEffects and isUnderlineButtonEffect for supported values. Avatar sizes/shapes/group layouts are exported as constants.

Button effects: `fill-center-x` and `fill-center-y` expand along the indicated axis; `underline-from-left`, `underline-from-right` and `underline-from-center` specify the origin; `border-wipe-right` reveals the outline from left to right. Underline effects apply only to text buttons without a tone. An `aria-disabled` button remains focusable but suppresses activation and the default form action. Checkbox supports outline/bounce and indeterminate state; controlled form resets restore the initial model after native dispatch unless canceled. Spinner supports `sweeping-arc` and keeps its activation delay when only appearance changes.

**Reference:** [button](https://github.com/palmui/palmui.github.io/blob/main/docs/components/button.md) · [avatar](https://github.com/palmui/palmui.github.io/blob/main/docs/components/avatar.md) · [breadcrumb](https://github.com/palmui/palmui.github.io/blob/main/docs/components/breadcrumb.md) · [profile-card](https://github.com/palmui/palmui.github.io/blob/main/docs/components/profile-card.md) · [form-state](https://github.com/palmui/palmui.github.io/blob/main/docs/components/form-state.md) · [Shared CSS contract](https://github.com/palmui/styles)

License: UNLICENSED. See [third-party notices](./THIRD_PARTY_NOTICES.md).

# @palmui/vue-cards

ProfileCard with image fallback, verified status, profile statistics and application-owned actions.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { ProfileCard } from '@palmui/vue-cards';
const saved = ref(false);
</script>

<template>
  <ProfileCard name="Ada Lovelace" v-model:saved="saved"
    :verified="true" @contact="() => console.log('Contact requested')" />
</template>
```

## API

| Prop | Meaning |
| --- | --- |
| name | Required string. |
| description, imageSrc, imageAlt | Optional description and image; imageAlt defaults to name. |
| verified, verifiedLabel | Verified status (false by default) and localized label. |
| stats | Readonly array of {label: string, value: string or number, kind?: 'rating'}; defaults to empty. |
| contactLabel, saveLabel | Action labels. |

`v-model:saved` is a boolean, default false. The `contact` event has no payload. The component does not contact a server or persist the saved state. Image failures fall back to a placeholder; changing imageSrc retries loading. The same component is exported by @palmui/vue-primitives and the aggregate @palmui/vue. ProfileCardProps and ProfileCardStat are exported types.

**Reference:** [profile-card](https://github.com/palmui/palmui.github.io/blob/main/docs/components/profile-card.md) · [Native API](https://github.com/palmui/cards)

License: UNLICENSED.

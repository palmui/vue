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

## Multiple Vue applications

ProfileCard uses Vue's `useId()` to label the article with its heading. If separate applications mount in the same document or share a shadow root, set a distinct, stable [ID prefix](https://vuejs.org/api/application.html#app-config-idprefix) on each application before mounting. Cards in a single application already share a counter.

```ts
import { createApp } from 'vue'
import { ProfileCard } from '@palmui/vue-cards'

const directory = createApp(ProfileCard, { name: 'Ada Lovelace' })
directory.config.idPrefix = 'directory'
directory.mount('#directory')

const sidebar = createApp(ProfileCard, { name: 'Grace Hopper' })
sidebar.config.idPrefix = 'sidebar'
sidebar.mount('#sidebar')
```

For server rendering, set the same prefix on each corresponding `createSSRApp` instance before rendering on the server and before hydration in the browser.

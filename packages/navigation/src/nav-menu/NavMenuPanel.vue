<script setup lang="ts">
import NavMenuEntry from './NavMenuEntry.vue'
import type { NavMenuItem, NavMenuLink } from './types.js'
defineProps<{ item: NavMenuItem; activeValue?: string | null | undefined; mobile?: boolean | undefined }>()
const emit = defineEmits<{ select: [item: NavMenuLink, event: MouseEvent] }>()
defineSlots<{ item?(props: { item: NavMenuLink }): unknown; leading?(props: { item: NavMenuLink }): unknown; trailing?(props: { item: NavMenuLink }): unknown; featured?(props: { item: NavMenuLink }): unknown }>()
</script>
<template>
  <div class="palm-ui-nav-panel" :data-layout="item.panel?.layout ?? 'list'" :data-mobile="mobile || undefined">
    <div class="palm-ui-nav-panel__groups"><section v-for="(group, groupIndex) in item.panel?.groups" :key="groupIndex" class="palm-ui-nav-group"><header v-if="group.label || group.description"><h3 v-if="group.label">{{ group.label }}</h3><p v-if="group.description">{{ group.description }}</p></header>
      <component :is="group.listStyle === 'numbered' ? 'ol' : 'ul'" class="palm-ui-nav-list" :data-style="group.listStyle ?? 'plain'">
        <template v-for="(entry, index) in group.items" :key="entry.kind === 'heading' || entry.kind === 'separator' ? `${entry.kind}-${index}` : entry.value">
          <li v-if="entry.kind === 'separator'" class="palm-ui-nav-separator" role="separator"></li>
          <li v-else-if="entry.kind === 'heading'" class="palm-ui-nav-group__heading"><h3>{{ entry.label }}</h3></li>
          <li v-else><NavMenuEntry :item="entry" :active="entry.value === activeValue" @select="(link,event) => emit('select',link,event)"><template v-if="$slots.item" #default="scope"><slot name="item" v-bind="scope" /></template><template v-if="$slots.leading" #leading="scope"><slot name="leading" v-bind="scope" /></template><template v-if="$slots.trailing" #trailing="scope"><slot name="trailing" v-bind="scope" /></template></NavMenuEntry></li>
        </template>
      </component>
    </section></div>
    <aside v-if="item.panel?.featured" class="palm-ui-nav-featured"><slot name="featured" :item="item.panel.featured"><NavMenuEntry :item="item.panel.featured" :active="item.panel.featured.value === activeValue" @select="(link,event) => emit('select',link,event)" /></slot></aside>
  </div>
</template>

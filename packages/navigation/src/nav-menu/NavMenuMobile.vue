<script setup lang="ts">
import { computed } from 'vue'
import { activeMenuRoot } from '@palmui/navigation'
import { IconChevronDown } from '@tabler/icons-vue'
import NavMenuPanel from './NavMenuPanel.vue'
import NavMenuEntry from './NavMenuEntry.vue'
import type { NavMenuItem, NavMenuLink } from './types.js'
const props = defineProps<{ items: readonly NavMenuItem[]; activeValue: string | null; expanded: string | null }>()
const activeRoot = computed(() => activeMenuRoot(props.items, props.activeValue))
const emit = defineEmits<{ toggle: [item: NavMenuItem]; select: [item: NavMenuLink,event: MouseEvent] }>()
defineSlots<{ panel?(props:{item:NavMenuItem}):unknown; item?(props:{item:NavMenuLink}):unknown; leading?(props:{item:NavMenuLink}):unknown; trailing?(props:{item:NavMenuLink}):unknown; featured?(props:{item:NavMenuLink}):unknown }>()
</script>
<template>
  <ul class="palm-ui-nav-mobile-list"><li v-for="item in items" :key="item.value"><template v-if="item.panel"><button type="button" class="palm-ui-nav-mobile-trigger"
      :data-active="item === activeRoot || undefined"
      :style="item === activeRoot ? undefined : { color: 'var(--palm-nav-menu-foreground)' }"
      :disabled="item.disabled" :aria-expanded="expanded === item.value" @click="emit('toggle',item)">{{ item.label }}<IconChevronDown :size="16" aria-hidden="true" /></button><template v-if="expanded === item.value"><slot name="panel" :item="item"><NavMenuPanel :item="item" :active-value="activeValue" mobile @select="(entry,event)=>emit('select',entry,event)"><template v-if="$slots.item" #item="scope"><slot name="item" v-bind="scope" /></template><template v-if="$slots.leading" #leading="scope"><slot name="leading" v-bind="scope" /></template><template v-if="$slots.trailing" #trailing="scope"><slot name="trailing" v-bind="scope" /></template><template v-if="$slots.featured" #featured="scope"><slot name="featured" v-bind="scope" /></template></NavMenuPanel></slot></template></template><NavMenuEntry v-else :item="item" :active="item.value === activeValue" @select="(entry,event)=>emit('select',entry,event)" /></li></ul>
</template>

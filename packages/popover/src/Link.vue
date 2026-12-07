<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { IconArrowUpRight } from '@tabler/icons-vue'
import LinkUrlPreview from './LinkUrlPreview.vue'
import type { LinkProps } from './link.types.js'
import { resolveLinkRel } from '@palmui/popover'

defineOptions({ inheritAttrs: false })
const {
  href, target, rel, variant = 'accent', underline = 'always', underlineStyle = 'solid', external, preview, previewLabels,
} = defineProps<LinkProps>()
const anchor = useTemplateRef<HTMLAnchorElement>('anchor')
const resolvedRel = computed(() => resolveLinkRel(target, rel))

defineSlots<{
  default?(): unknown
  leading?(): unknown
  trailing?(): unknown
}>()
</script>

<template>
  <LinkUrlPreview :anchor="preview ? anchor : null" :href="href" :labels="previewLabels">
    <a
      ref="anchor" v-bind="$attrs" class="palm-ui-link" :href="href" :target="target" :rel="resolvedRel"
      :data-variant="variant" :data-underline="underline" :data-underline-style="underlineStyle"
    >
      <span v-if="$slots.leading" class="palm-ui-link__icon palm-ui-link__icon--leading" aria-hidden="true">
        <slot name="leading" />
      </span>
      <span class="palm-ui-link__label"><slot /></span>
      <span v-if="external || $slots.trailing" class="palm-ui-link__icon palm-ui-link__icon--trailing" aria-hidden="true">
        <slot name="trailing"><IconArrowUpRight /></slot>
      </span>
    </a>
  </LinkUrlPreview>
</template>

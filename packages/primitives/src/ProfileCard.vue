<script setup lang="ts">
import { IconBookmark, IconBookmarkFilled, IconMail, IconRosetteDiscountCheckFilled, IconStarFilled, IconUser } from '@tabler/icons-vue'
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue'
import Button from './Button.vue'
import IconButton from './IconButton.vue'
import { PROFILE_CARD_LABELS, profileImageSource, type ProfileCardProps } from '@palmui/cards'

const {
  name, description, imageSrc, imageAlt, verified = false,
  verifiedLabel = PROFILE_CARD_LABELS.verifiedLabel, stats = [], contactLabel = PROFILE_CARD_LABELS.contactLabel, saveLabel = PROFILE_CARD_LABELS.saveLabel,
} = defineProps<ProfileCardProps>()
const emit = defineEmits<{ contact: [] }>()
const saved = defineModel<boolean>('saved', { default: false })
const headingId = useId()

const source = computed(() => profileImageSource(imageSrc))
const photo = useTemplateRef<HTMLImageElement>('photo')
const failed = shallowRef(false)
watch(source, () => { failed.value = false }, { flush: 'sync' })
function markImageFailed(image: HTMLImageElement) {
  if (image === photo.value) failed.value = true
}
watch(photo, image => {
  if (image?.complete && image.naturalWidth === 0) markImageFailed(image)
}, { flush: 'post' })
</script>

<template>
  <article class="palm-ui-card palm-ui-profile-card" :aria-labelledby="headingId">
    <div class="palm-ui-card__inset palm-ui-profile-card__media">
      <img v-if="source && !failed" :key="source" ref="photo" :src="source" :alt="imageAlt ?? name" decoding="async"
        @error="markImageFailed($event.currentTarget as HTMLImageElement)" />
      <div v-else class="palm-ui-profile-card__placeholder" aria-hidden="true"><IconUser :size="32" /></div>
    </div>

    <header class="palm-ui-profile-card__header">
      <div class="palm-ui-profile-card__identity">
        <h2 :id="headingId" class="palm-ui-card__heading">{{ name }}</h2>
        <span v-if="verified" class="palm-ui-profile-card__verified" role="img" :aria-label="verifiedLabel" :title="verifiedLabel">
          <IconRosetteDiscountCheckFilled :size="16" aria-hidden="true" />
        </span>
      </div>
      <p v-if="description" class="palm-ui-card__description">{{ description }}</p>
    </header>

    <dl v-if="stats.length" class="palm-ui-profile-card__stats">
      <div v-for="(stat, index) in stats" :key="index" class="palm-ui-profile-card__stat">
        <dt>{{ stat.label }}</dt>
        <dd><IconStarFilled v-if="stat.kind === 'rating'" :size="14" aria-hidden="true" />{{ stat.value }}</dd>
      </div>
    </dl>

    <footer class="palm-ui-profile-card__actions">
      <Button class="palm-ui-profile-card__contact" @click="!$event.defaultPrevented && emit('contact')">
        <template #leading><IconMail :size="18" /></template>{{ contactLabel }}
      </Button>
      <IconButton variant="secondary" :label="saveLabel" :aria-pressed="saved" @click="!$event.defaultPrevented && (saved = !saved)">
        <IconBookmarkFilled v-if="saved" :size="18" />
        <IconBookmark v-else :size="18" />
      </IconButton>
    </footer>
  </article>
</template>

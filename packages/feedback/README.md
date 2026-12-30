# @palmui/vue-feedback

Timelines, tours, consent, checklists, polls, navigation progress and themed notifications.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/modal/styles.css';
import '@palmui/feedback/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { RouteProgress, NotificationBell } from '@palmui/vue-feedback';
const active = ref(false);
</script>

<template>
  <RouteProgress v-model:active="active" />
  <NotificationBell :count="3" @click="active = !active" />
</template>
```

## API overview

| Component | Consumer contract |
| --- | --- |
| Timeline | items, variant, grouping, timeZone, loading/hasMore, labels, v-model:expandedKeys; load-more event; marker/title/description/details/empty/footer slots. |
| Tour | steps, progress (fraction default), spotlightPadding, labels, v-model (open), v-model:step (index); finish/skip events; default slot receives step/index. |
| CookieConsent | categories, variant, position, policyHref, storageKey, version, labels; v-model: ConsentSelection or null; v-model:settings; decide event. |
| SetupChecklist | items, title, description, formatProgress, variant, position, collapsible, dismissible, labels; completed-ID v-model, v-model:dismissed; action/secondaryAction/complete events. |
| Poll | question, options, modelValue/defaultValue, showResults, disabled, pending, animate, size, tone, locale, labels; vote(id, option); option/footer slots. |
| RouteProgress | v-model:active (false), value, delay (150 ms), finishDelay (220 ms), label, tone, position; exposed start()/finish(). |
| NotificationBell | count (0), max (99), size, tone, disabled, animate, label, unreadLabel; click(MouseEvent). |
| CommentSubscriptionButton | boolean v-model (false), label, pending, disabled, animate. |

Consent storage is optional and the application is responsible for enforcing selected categories. Tour finish/skip requires accepted dismissal. Timeline grouping depends on platform Intl data. Poll results are supplied by the application, not a voting service.

### Timeline server rendering

Pass the same explicit `locale` and `timeZone` to the server render and the first client render. When grouping by day, also capture `now` on the server and send that ISO timestamp to the client with the other props. This keeps day sections, time labels and relative labels such as “today” stable through hydration across different time zones and across midnight.

A client-only Timeline can omit `timeZone` to use the browser's local zone. For a server-rendered Timeline, an application can switch to the client's preferences after hydration.

### Timeline keyboard navigation

When a focused **Load more** button is disabled for loading, focus moves to the loading message. Once loading finishes, the first new event in display order receives focus, or the button receives focus again for a retry. If the button disappears without new events, focus moves to the last event or the empty message. These handoffs stop as soon as the user moves elsewhere. Event titles without a disclosure and status messages stay out of the Tab order. The application manages focus for a custom footer.

Keep event IDs stable across changes to grouping or time zone. The component restores the corresponding disclosure or detail control when a day group changes. Give controls in the details slot stable IDs if their order can change. Closing a focused detail returns focus to its disclosure.

### Notifications

Install the independent [Notifys](https://github.com/Shelamkoff/notifys) 2.x engine, then load its styles followed by the adapter CSS:

```ts
import 'notifys/style.css';
import '@palmui/feedback/notifications.css';
import { Notifier } from 'notifys';
import { usePalmNotifier } from '@palmui/vue-feedback';

// Inside component setup:
const notifier = usePalmNotifier(() => new Notifier('bottom-right'));
// In a mounted component's event handler:
notifier.value?.show('success', { message: 'Saved' });
```

The composable returns a shallow readonly ref, null until mounted and during SSR; it owns and destroys the notifier. Notification messages are plain text. Apply Palm tokens at the document root.

**Reference:** [feedback-components](https://github.com/palmui/palmui.github.io/blob/main/docs/components/feedback-components.md) · [timeline](https://github.com/palmui/palmui.github.io/blob/main/docs/components/timeline.md) · [poll](https://github.com/palmui/palmui.github.io/blob/main/docs/components/poll.md) · [notifications](https://github.com/palmui/palmui.github.io/blob/main/docs/components/notifications.md) · [Native API](https://github.com/palmui/feedback)

License: UNLICENSED.

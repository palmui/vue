# @palmui/vue-booking

Appointment selection and native radio-based time-slot controls for Vue.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/popover/dropdown-menu.css';
import '@palmui/date-picker/styles.css';
import '@palmui/booking/styles.css';
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { AppointmentBooking, type AppointmentSelection, type BookingDay } from '@palmui/vue-booking';
const selection = ref<AppointmentSelection | null>(null);
const days: BookingDay[] = [{ date: '2026-12-10', slots: [{ id: 'morning', label: '10:00' }] }];
</script>

<template>
  <AppointmentBooking v-model="selection" :days="days"
    initial-date="2026-12-10" time-zone="Europe/Stockholm" locale="en"
    @confirm="request => console.log(request)" />
</template>
```

## API

| Component | Contract |
| --- | --- |
| TimeSlotPicker | v-model: string or null (default null). Required slots; label, emptyLabel, unavailableLabel, variant (soft/solid), layout (grid/list), columns, disabled, required, name, form. |
| AppointmentBooking | v-model: AppointmentSelection or null; v-model:view: week (default) or month. Required days; initialDate, locale (ru), timeZone, weekStartsOn (1), showConfirm (true), disabled, pending, error and labels. |

TimeSlotPicker form reset restores its initial slot if it is still available; otherwise it emits null when the model changes. It never selects a replacement automatically. A later reset can restore the initial slot if it becomes available again. After moving the mounted picker between root trees, call its exposed `refreshFormOwner()` before an immediate reset in the same JavaScript turn. Selection and subsequent rendering also reconcile the current root; refreshing is silent and preserves the initial slot.

Both expose a slot named `slot` with `{ slot, selected }`. A TimeSlot has string id, label and optional description/disabled. A BookingDay has a civil date (YYYY-MM-DD) and readonly slots. AppointmentSelection is {date, slotId}; slotId is nullable. The confirm event emits AppointmentRequest with date, slot and optional timeZone. The application must revalidate availability and perform the actual reservation. Use the compatible engine required by the date-picker package for month view.

**Reference:** [booking](https://github.com/palmui/palmui.github.io/blob/main/docs/components/booking.md) · [Native API](https://github.com/palmui/booking)

License: UNLICENSED.

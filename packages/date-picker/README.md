# @palmui/vue-date-picker

Date, calendar, time and period fields for Vue, including editable input, range selection and confirmation.

Requires Vue 3.5+ and compatible Palm UI 0.1.0 packages. See [installation](https://github.com/palmui/vue#installation) for source-built packages.

## Usage

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/popover/dropdown-menu.css';
import '@palmui/date-picker/styles.css';
```

Use the canonical `@shelamkoff/date-picker` ^0.2.0 engine. All four Vue components delegate editing, validation, form submission, reset and time selection to the native implementation. Server rendering presents the same normalized value, display format and hidden form controls as the native field, with a read-only input until hydration. Dates are local civil values; use the same local calendar context on server and client to avoid hydration discrepancies.

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { DatePicker, TimePicker } from '@palmui/vue-date-picker';
const date = ref<Date | null>(null);
const time = ref<string | null>(null);
</script>

<template>
  <DatePicker v-model="date" label="Date" :options="{ view: 'calendar' }" />
  <TimePicker v-model="time" label="Time" :options="{ minuteStep: 5 }" />
</template>
```

## API overview

| Component | Model and options |
| --- | --- |
| DatePicker | Date or null in single mode, readonly Date[] in multiple mode, CalendarRange in range mode. options.view selects wheel/calendar; options.mode selects selection mode. |
| CalendarDatePicker | CalendarSelectionValue, with single/multiple/range mode, months (1/2), presets and confirm options. |
| TimePicker | HH:mm string or null, with time-engine options such as minuteStep. |
| PeriodPicker | YYYY-MM or YYYY string or null, with precision month/year (month by default). |

All accept name, form, label, appearance, size, radius and typed options. Date/calendar fields also accept format. Calendar fields expose additional accessibility and alignment props. The change event includes the committed value and reason (including `reset`); open(), close() and focus() are exposed methods. Range confirmation keeps a draft until Apply; invalid typed drafts do not replace the committed form value. Use local civil dates, not UTC timestamps, when expressing calendar selections. The exported props, option and change-reason types describe the engine-specific settings.

**Reference:** [date-picker](https://github.com/palmui/palmui.github.io/blob/main/docs/components/date-picker.md) · [Native API](https://github.com/palmui/date-picker)

License: UNLICENSED.

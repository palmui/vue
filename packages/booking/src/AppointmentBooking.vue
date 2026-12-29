<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-vue'
import { createBookingIndex, bookingWeek, bookingWeekDates, bookingWeekBounds, clampBookingWeek, shiftBookingWeek, parseCivilDate as parse, formatCivilDate as key, normalizeWeekStart, selectedTimeSlot, bookingLabels, selectBookingDate, selectBookingTime, bookingRequest } from '@palmui/booking'
import { Button, IconButton } from '@palmui/vue-primitives'
import { DatePicker, type DatePickerOptions } from '@palmui/vue-date-picker'
import TimeSlotPicker from './TimeSlotPicker.vue'
import type { AppointmentBookingProps, AppointmentRequest, AppointmentSelection, TimeSlot } from './booking.types.js'

const model = defineModel<AppointmentSelection | null>({ default: null })
const view = defineModel<'week' | 'month'>('view', { default: 'week' })
const {
  days, initialDate, locale = 'ru', timeZone, weekStartsOn = 1, showConfirm = true,
  disabled = false, pending = false, error, labels,
} = defineProps<AppointmentBookingProps>()
const emit = defineEmits<{ confirm: [request: AppointmentRequest] }>()
defineSlots<{ slot?(props: { slot: TimeSlot; selected: boolean }): unknown }>()

const startDay = computed(() => normalizeWeekStart(weekStartsOn))
const index = computed(() => createBookingIndex(days))
const first = computed(() => index.value.first)
const last = computed(() => index.value.last)
const enabled = computed(() => index.value.enabled)
const date = computed(() => parse(model.value?.date))
const specifiedDate = computed(() => date.value ?? parse(initialDate))
const baseline = computed(() => specifiedDate.value ?? first.value)
const week = shallowRef<Date>()
watch([() => specifiedDate.value?.getTime(), view, startDay, index], ([anchor, display, start, available], previous) => {
  const [oldAnchor, oldDisplay, oldStart] = previous
  const sameViewportInputs = anchor === oldAnchor && display === oldDisplay && start === oldStart
  const retained = sameViewportInputs ? clampBookingWeek(available, week.value, start) : undefined
  week.value = retained ?? bookingWeek(available, model.value, initialDate, start)
}, { immediate: true })
const weekDays = computed(() => bookingWeekDates(week.value, startDay.value).map(day => day.date))
const weekBounds = computed(() => bookingWeekBounds(index.value, week.value, startDay.value))
const slots = computed(() => index.value.byDate.get(model.value?.date ?? '') ?? [])
const chosen = computed(() => selectedTimeSlot(slots.value, model.value?.slotId))
const locked = computed(() => disabled || pending)
const copy = computed(() => bookingLabels(locale, labels))
const shortDay = computed(() => new Intl.DateTimeFormat(locale, { weekday: 'short' }))
const fullDate = computed(() => new Intl.DateTimeFormat(locale, {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  ...(view.value === 'month' ? { calendar: 'gregory' } : {}),
}))
const weekRange = computed(() => {
  const firstDay = weekDays.value[0], lastDay = weekDays.value.at(-1)
  if (!firstDay || !lastDay) return ''
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' })
    .formatRange(firstDay, lastDay)
})
const calendarOptions = computed<DatePickerOptions>(() => {
  const dates = enabled.value
  return {
    view: 'calendar', inline: true, locale, disabled: locked.value, weekStartsOn: startDay.value,
    minDate: first.value, maxDate: last.value, showToday: false, showOutsideDays: false,
    now: baseline.value ? () => baseline.value! : undefined,
    disabledDate: day => !dates.has(key(day)),
  }
})

function navigate(direction: -1 | 1): void {
  if (!week.value || locked.value || !(direction < 0 ? weekBounds.value.previous : weekBounds.value.next)) return
  week.value = shiftBookingWeek(week.value, direction, startDay.value)
}
function selectDate(value: Date | null | undefined): void {
  if (!value) return
  const next = selectBookingDate(index.value, model.value, key(value), locked.value)
  if (next !== model.value) model.value = next
}
function selectTime(value: string | null): void {
  const next = selectBookingTime(index.value, model.value, value, locked.value)
  if (next !== model.value) model.value = next
}
function confirm(event: MouseEvent): void {
  if (event.defaultPrevented) return
  const request = bookingRequest(index.value, model.value, timeZone, locked.value)
  if (request) emit('confirm', request)
}
</script>

<template>
  <section class="palm-ui-appointment-booking" :aria-busy="pending || undefined">
    <div class="palm-ui-appointment-booking__panels">
      <section class="palm-ui-appointment-booking__date" :aria-label="copy.date">
        <h3 class="palm-ui-appointment-booking__heading">{{ copy.date }}</h3>
        <DatePicker v-if="view === 'month'" :model-value="date ?? null" :options="calendarOptions" @update:model-value="selectDate" />
        <template v-else-if="week">
          <div class="palm-ui-appointment-booking__week-nav">
            <IconButton :label="copy.previousWeek" :disabled="locked || !weekBounds.previous" size="sm" @click="navigate(-1)">
              <IconChevronLeft :size="18" />
            </IconButton>
            <span aria-live="polite">{{ weekRange }}</span>
            <IconButton :label="copy.nextWeek" :disabled="locked || !weekBounds.next" size="sm" @click="navigate(1)">
              <IconChevronRight :size="18" />
            </IconButton>
          </div>
          <div class="palm-ui-appointment-booking__days">
            <button v-for="day in weekDays" :key="key(day)" type="button" :aria-label="fullDate.format(day)"
              :aria-pressed="key(day) === model?.date" :disabled="locked || !enabled.has(key(day))" @click="!$event.defaultPrevented && selectDate(day)">
              <span>{{ shortDay.format(day) }}</span><strong>{{ day.getDate() }}</strong>
            </button>
          </div>
        </template>
        <p v-else class="palm-ui-time-slot-picker__empty">{{ copy.empty }}</p>
      </section>
      <section class="palm-ui-appointment-booking__time" :aria-label="copy.time">
        <TimeSlotPicker :model-value="chosen?.id ?? null" :slots="slots" :label="copy.time" :disabled="locked"
          :unavailable-label="copy.unavailable" :empty-label="date ? copy.empty : copy.chooseDate" @update:model-value="selectTime">
          <template v-if="$slots.slot" #slot="scope"><slot name="slot" v-bind="scope" /></template>
        </TimeSlotPicker>
      </section>
    </div>
    <p v-if="error" class="palm-ui-appointment-booking__error" role="alert">{{ error }}</p>
    <footer v-if="showConfirm" class="palm-ui-appointment-booking__footer">
      <div v-if="date" class="palm-ui-appointment-booking__summary" aria-live="polite">
        {{ fullDate.format(date) }}<strong v-if="chosen">{{ chosen.label }}</strong>
      </div>
      <Button :disabled="disabled || !chosen" :loading="pending" @click="confirm">{{ pending ? copy.pending : copy.confirm }}</Button>
    </footer>
  </section>
</template>

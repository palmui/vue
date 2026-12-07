import type { Component } from 'vue'
import type { SetupChecklistItem as CoreChecklistItem } from '@palmui/feedback'
export type { ProgressVariant, SpinnerVariant, FeedbackSize, FeedbackTone } from '@palmui/vue-primitives'
export type { TourStep, TourProgress, ConsentCategory, ConsentSelection } from '@palmui/feedback'
export type SetupChecklistItem = CoreChecklistItem<Component>

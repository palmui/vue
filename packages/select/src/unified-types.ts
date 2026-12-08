import type { SelectProps } from './types.js'
/** One implementation and one interaction contract; variant only changes presentation defaults. */
export type UnifiedSelectProps<T = Record<string, unknown>> = SelectProps<T>
export type TypeaheadSelectProps<T = Record<string, unknown>> = SelectProps<T> & { variant: 'typeahead' }

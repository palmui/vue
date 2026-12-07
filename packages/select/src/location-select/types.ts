import type { PhoneCountry } from '@palmui/forms'
import type { SelectProps } from '../types.js'

export type LocationSelectProps = Pick<SelectProps, 'id' | 'name' | 'form' | 'label' | 'placeholder' | 'size' | 'appearance' | 'required' | 'disabled' | 'clearable' | 'error'>

export type CountrySelectPrefix = 'flag' | 'icon' | 'code' | 'calling-code' | 'none'

export interface CountrySelectProps extends LocationSelectProps {
  locale?: string | undefined
  countries?: readonly PhoneCountry[] | undefined
  countryNames?: Partial<Record<PhoneCountry, string>> | undefined
  prefix?: CountrySelectPrefix | undefined
  showFlag?: boolean | undefined
  showCountryCode?: boolean | undefined
  showCallingCode?: boolean | undefined
}

import type { TimeZoneGroupBy } from '@palmui/select'
export type { TimeZoneGroupBy } from '@palmui/select'
export type TimeZoneSelectPrefix = 'icon' | 'offset' | 'none'

export interface TimeZoneSelectProps extends LocationSelectProps {
  locale?: string | undefined
  searchable?: boolean | undefined
  timeZones?: readonly string[] | undefined
  suggestedZones?: readonly string[] | undefined
  prefix?: TimeZoneSelectPrefix | undefined
  groupBy?: TimeZoneGroupBy | undefined
  showOffset?: boolean | undefined
  showTime?: boolean | undefined
  detect?: boolean | undefined
  date?: Date | undefined
}

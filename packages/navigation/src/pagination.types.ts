export type PaginationVariant = 'numbered' | 'compact'

export interface PaginationLabels {
  navigation?: string | undefined
  previous?: string | undefined
  next?: string | undefined
  page?: string | undefined
  of?: string | undefined
  status?: ((page: number, total: number) => string) | undefined
  pageLabel?: ((page: number) => string) | undefined
}

export interface PaginationProps {
  total: number
  modelValue?: number | undefined
  defaultPage?: number | undefined
  variant?: PaginationVariant | undefined
  animated?: boolean | undefined
  disabled?: boolean | undefined
  showPrevious?: boolean | undefined
  showNext?: boolean | undefined
  hrefForPage?: ((page: number) => string) | undefined
  labels?: PaginationLabels | undefined
}

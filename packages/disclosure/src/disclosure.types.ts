export type DisclosureHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6
export type DisclosureIndicator = 'chevron' | 'plus'

export interface AccordionItem {
  value: string
  label: string
  content?: string | undefined
  disabled?: boolean | undefined
}

export type AccordionVariant = 'default' | 'divided' | 'plus' | 'circular'

export interface AccordionProps {
  items: readonly AccordionItem[]
  variant?: AccordionVariant | undefined
  indicator?: DisclosureIndicator | undefined
  headingLevel?: DisclosureHeadingLevel | undefined
  multiple?: boolean | undefined
  animate?: boolean | undefined
}

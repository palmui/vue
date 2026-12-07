export interface ProfileCardStat {
  label: string
  value: string | number
  kind?: 'rating' | undefined
}

export interface ProfileCardProps {
  name: string
  description?: string | undefined
  imageSrc?: string | null | undefined
  imageAlt?: string | undefined
  verified?: boolean | undefined
  verifiedLabel?: string | undefined
  stats?: readonly ProfileCardStat[] | undefined
  contactLabel?: string | undefined
  saveLabel?: string | undefined
}

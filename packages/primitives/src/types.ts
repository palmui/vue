export type Tone = 'white' | 'blue' | 'accent' | 'green' | 'yellow' | 'red';
export type ProgressVariant = 'bar' | 'segmented' | 'ring';
export type SpinnerVariant = 'ring' | 'sweeping-arc' | 'dots' | 'bars' | 'pulse' | 'orbit' | 'spokes';
export type FeedbackSize = 'sm' | 'md' | 'lg';
export type FeedbackTone = Tone | 'current';

export interface BadgeProps { tone?: Tone | undefined }
export interface ProgressProps {
  value?: number | null | undefined;
  max?: number | undefined;
  buffer?: number | undefined;
  segments?: number | undefined;
  variant?: ProgressVariant | undefined;
  size?: FeedbackSize | undefined;
  tone?: FeedbackTone | undefined;
  label?: string | undefined;
  showValue?: boolean | undefined;
}
export interface SpinnerProps {
  active?: boolean | undefined;
  variant?: SpinnerVariant | undefined;
  size?: FeedbackSize | undefined;
  tone?: FeedbackTone | undefined;
  delay?: number | undefined;
  label?: string | undefined;
  speed?: number | undefined;
}

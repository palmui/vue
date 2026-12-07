export interface CheckboxProps {
  label?: string | undefined;
  form?: string | undefined;
  variant?: 'outline' | 'bounce' | undefined;
  indeterminate?: boolean | undefined;
}
export interface RadioProps {
  label?: string | undefined;
  name?: string | undefined;
  value: string | number;
  form?: string | undefined;
}
export interface SwitchProps {
  label: string;
  disabled?: boolean | undefined;
  name?: string | undefined;
  form?: string | undefined;
}

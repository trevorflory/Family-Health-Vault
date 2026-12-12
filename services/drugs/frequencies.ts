/** Common Rx frequency options for caregiver-friendly dropdowns. */
export const MED_FREQUENCY_OPTIONS = [
  { value: 'Once daily', label: 'Once daily (morning)' },
  { value: 'Once daily at bedtime', label: 'Once daily (bedtime)' },
  { value: 'Twice daily', label: 'Twice daily (morning + evening)' },
  { value: 'Three times daily', label: 'Three times daily' },
  { value: 'Four times daily', label: 'Four times daily' },
  { value: 'Every other day', label: 'Every other day' },
  { value: 'Weekly', label: 'Once weekly' },
  { value: 'As needed (PRN)', label: 'As needed (PRN)' },
  { value: 'Custom', label: 'Custom / other…' },
] as const;

export type MedFrequencyValue = (typeof MED_FREQUENCY_OPTIONS)[number]['value'];

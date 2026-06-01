// Structured work-location dropdown options for learner and pioneer onboarding.
// Fixed list. Saves as string to DB.

export const WORK_LOCATIONS = [
  'Remote',
  'Hybrid',
  'On-site',
  'Flexible',
] as const;

export type WorkLocation = (typeof WORK_LOCATIONS)[number];

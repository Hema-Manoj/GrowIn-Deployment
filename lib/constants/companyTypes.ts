// Structured company-type dropdown options for pioneer onboarding.
// Fixed list — no custom fallback. Saves as string to DB.

export const COMPANY_TYPES = [
  'Startup',
  'MNC',
  'Product Company',
  'Service Company',
  'FAANG / Big Tech',
  'Government',
  'NGO',
  'Research Institution',
  'Hospital',
  'Educational Institution',
  'Consulting Firm',
  'Law Firm',
  'Media Company',
  'Manufacturing Company',
  'Freelance / Self-employed',
  'Open Source',
  'Family Business',
] as const;

export type CompanyType = (typeof COMPANY_TYPES)[number];

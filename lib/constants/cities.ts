// Curated tech-city list for GrowIn onboarding combobox.
// Values save as plain strings to DB — no schema changes needed.

export const TECH_CITIES = [
  'Bangalore',
  'Hyderabad',
  'Pune',
  'Chennai',
  'Mumbai',
  'Delhi / NCR',
  'Noida',
  'Gurgaon',
  'Kolkata',
  'Ahmedabad',
  'Kochi',
  'Jaipur',
  'Indore',
  'Chandigarh',
  'Nagpur',
  'Coimbatore',
  'Bhubaneswar',
  'Thiruvananthapuram',
  'Remote',
] as const;

export type TechCity = (typeof TECH_CITIES)[number];

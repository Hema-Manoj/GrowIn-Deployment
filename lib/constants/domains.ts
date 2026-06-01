// Canonical tech-domain master list for GrowIn onboarding.
// Standardises values flowing into embeddings and AI matching.

export const DOMAINS = [
  // TECH
  'Software Engineering',
  'Frontend Development',
  'Backend Development',
  'Full Stack Development',
  'AI / Machine Learning',
  'AI/ML',
  'Data Science',
  'Data Engineering',
  'DevOps',
  'Cloud Engineering',
  'Cybersecurity',
  'Mobile Development',
  'Blockchain',
  'Game Development',
  'Embedded Systems',
  'Robotics',
  'AR / VR',
  'QA & Testing',
  'Technical Writing',
  'Systems Programming',
  'Computer Vision',
  'Natural Language Processing',

  // BUSINESS
  'Product Management',
  'Business Strategy',
  'Operations',
  'Entrepreneurship',
  'Consulting',

  // DESIGN / CREATIVE
  'UI / UX Design',
  'UI/UX Design',
  'Graphic Design',
  'Animation',
  'Content Creation',
  'Media Production',

  // MARKETING
  'Marketing',
  'Growth Marketing',
  'Branding',
  'Sales',

  // FINANCE
  'Finance',
  'Investment Banking',
  'Accounting',
  'FinTech',

  // HEALTHCARE
  'Healthcare',
  'Medicine',
  'Clinical Research',
  'Biotechnology',

  // EDUCATION
  'Education',
  'Research',
  'Academia',

  // LEGAL
  'Law',
  'Compliance',

  // ENGINEERING
  'Mechanical Engineering',
  'Civil Engineering',
  'Electrical Engineering',
  'Electronics Engineering',
  'Architecture',

  // OTHERS
  'Supply Chain',
  'Human Resources',
  'Public Policy',
  'Sustainability',
  'Psychology',
] as const;

export type Domain = (typeof DOMAINS)[number];

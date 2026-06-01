// Canonical role-title master list shared by learner + pioneer onboarding.
// Used for: desired_title (learner), target_role (learner dream role), job_title (pioneer).
// Custom values allowed — these are autocomplete suggestions, not hard constraints.

export const ROLES = [
  // TECH
  'Software Engineer',
  'SDE-1',
  'SDE-2',
  'SDE-3 / Senior SDE',
  'Staff Engineer',
  'Principal Engineer',
  'Frontend Engineer',
  'Backend Engineer',
  'Full Stack Engineer',
  'ML Engineer',
  'AI Engineer',
  'Data Scientist',
  'Data Analyst',
  'Data Engineer',
  'Research Engineer',
  'Research Scientist',
  'DevOps Engineer',
  'Site Reliability Engineer',
  'Cloud Engineer',
  'Platform Engineer',
  'Security Engineer',
  'Embedded Systems Engineer',
  'Mobile App Developer',
  'iOS Developer',
  'Android Developer',
  'Solutions Architect',
  'Engineering Manager',
  'Technical Lead',
  'QA Engineer',
  'Blockchain Developer',
  'Computer Vision Engineer',
  'NLP Engineer',
  'Game Developer',
  'Intern / Fresher',
  'Cybersecurity Analyst',
  'Mobile Developer',

  // BUSINESS / MANAGEMENT
  'Product Manager',
  'Associate Product Manager',
  'Senior Product Manager',
  'Technical Product Manager',
  'Business Analyst',
  'Operations Associate',
  'Strategy Consultant',
  'Project Manager',
  'Program Manager',
  'Entrepreneur',
  'Founder',

  // MARKETING / SALES
  'Digital Marketing Specialist',
  'Growth Marketer',
  'Brand Strategist',
  'Sales Associate',
  'Account Manager',
  'Content Strategist',

  // DESIGN / CREATIVE
  'UI/UX Designer',
  'Product Designer',
  'Graphic Designer',
  'Motion Designer',
  'Video Editor',
  'Content Creator',
  'Creative Director',

  // FINANCE
  'Financial Analyst',
  'Investment Banking Analyst',
  'Accountant',
  'Auditor',
  'Equity Research Analyst',

  // HEALTHCARE
  'Doctor',
  'Nurse',
  'Pharmacist',
  'Clinical Researcher',
  'Healthcare Administrator',

  // EDUCATION
  'Teacher',
  'Professor',
  'Academic Researcher',
  'Education Counselor',

  // LEGAL
  'Lawyer',
  'Legal Associate',
  'Compliance Analyst',

  // HR
  'HR Associate',
  'Talent Acquisition Specialist',
  'Recruiter',

  // MEDIA / COMMUNICATION
  'Journalist',
  'Public Relations Associate',
  'Communications Specialist',

  // OTHERS
  'Civil Engineer',
  'Mechanical Engineer',
  'Electrical Engineer',
  'Architect',
  'Supply Chain Analyst',
] as const;

export type Role = (typeof ROLES)[number];

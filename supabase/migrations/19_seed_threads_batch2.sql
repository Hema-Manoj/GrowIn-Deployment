-- Seed: Batch 2 — 6 pioneer threads (Tier-3, Non-CS switch, Off-campus placement)
-- Run AFTER migration 18_seed_threads_batch1.sql

do $$
declare
  p5  uuid := 'a1000000-0000-0000-0000-000000000005';
  p6  uuid := 'a1000000-0000-0000-0000-000000000006';
  p7  uuid := 'a1000000-0000-0000-0000-000000000007';
  p8  uuid := 'a1000000-0000-0000-0000-000000000008';
  p9  uuid := 'a1000000-0000-0000-0000-000000000009';
  p10 uuid := 'a1000000-0000-0000-0000-000000000010';
  t5  uuid := gen_random_uuid();
  t6  uuid := gen_random_uuid();
  t7  uuid := gen_random_uuid();
  t8  uuid := gen_random_uuid();
  t9  uuid := gen_random_uuid();
  t10 uuid := gen_random_uuid();
begin

  insert into users (id, name, role, college, college_tier, city, domain, target_role)
  values
    (p5,  'Karan Mehta',    'pioneer', 'RKDF University',       'tier3', 'Bhopal',     'Computer Science', 'ML Engineer at Razorpay'),
    (p6,  'Divya Nair',     'pioneer', 'MG University Kerala',  'tier3', 'Kochi',      'Commerce',         'Frontend Dev at Zepto'),
    (p7,  'Arjun Patel',    'pioneer', 'Silver Oak University', 'tier3', 'Ahmedabad',  'Computer Science', 'Backend Dev at CRED'),
    (p8,  'Meera Joshi',    'pioneer', 'Pune University',       'tier2', 'Pune',       'Mathematics',      'Data Analyst at Paytm'),
    (p9,  'Vikram Singh',   'pioneer', 'CSVTU Bhilai',          'tier3', 'Bhilai',     'Computer Science', 'SWE at Infosys via off-campus'),
    (p10, 'Ananya Reddy',   'pioneer', 'Osmania University',    'tier2', 'Hyderabad',  'Civil Engineering', 'UX Designer at Zomato')
  on conflict (id) do nothing;

  -- Thread 5: Tier-3 → ML Engineer (Razorpay)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t5, p5, 'Tier-3 college to ML Engineer at Razorpay — the unglamorous truth',
          'published', 'ML Engineer', 'Machine Learning', 'RKDF University Bhopal', 'tier3', 22, true, now() - interval '1 day');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t5, 'background',  'RKDF University, Bhopal. 6.8 CGPA. No placement cell worth mentioning. The college had 3 companies visit in 4 years.', 0),
    (t5, 'preparation', 'Fast.ai course changed everything. Built image classifiers, NLP models. Deployed 2 models on HuggingFace Spaces. Wrote a blog on Medium that got 10k views.', 1),
    (t5, 'timeline',    'Month 1-6: Python + ML basics. Month 7-12: Deep learning + projects. Month 13-18: Applied to 80 companies, 6 interviews. Month 19-22: Razorpay offer.', 2),
    (t5, 'outcome',     'ML Engineer at Razorpay, Risk & Fraud team. 18 LPA. The blog post was what got me the first recruiter DM.', 3),
    (t5, 'advice',      'Build in public. A deployed model with a write-up beats a certificate every time. Tier-3 is a starting point, not a ceiling.', 4);

  -- Thread 6: Non-CS (Commerce) → Frontend Dev (Zepto)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t6, p6, 'B.Com to Frontend Developer at Zepto — I had never written code before 2022',
          'published', 'Frontend Developer', 'Web Development', 'MG University Kerala', 'tier3', 15, true, now() - interval '2 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t6, 'background',  'B.Com graduate from Kerala. Worked 1 year in an accounting firm. Discovered web dev through a free HTML/CSS course on freeCodeCamp.', 0),
    (t6, 'preparation', 'freeCodeCamp → The Odin Project → React. Built 5 projects including a budget tracker and a recipe app. Deployed everything on Vercel.', 1),
    (t6, 'timeline',    'Month 1-3: HTML/CSS/JS. Month 4-7: React + Tailwind. Month 8-11: TypeScript + Next.js. Month 12-15: Job hunt. 40 applications, 4 interviews, 1 offer.', 2),
    (t6, 'outcome',     'Frontend Developer at Zepto, Consumer App team. 12 LPA. Remote-first. The portfolio website was the deciding factor in my interview.', 3),
    (t6, 'advice',      'You don''t need a CS degree to be a frontend dev. You need a portfolio. Build real things, deploy them, write about them.', 4);

  -- Thread 7: Tier-3 → Backend Dev (CRED) off-campus
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t7, p7, 'Off-campus to CRED Backend — how I got in without a single on-campus drive',
          'published', 'Backend Developer', 'Computer Science', 'Silver Oak University Ahmedabad', 'tier3', 12, true, now() - interval '5 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t7, 'background',  'Silver Oak University, Ahmedabad. Our college had zero product company placements. Everyone was going to TCS/Wipro. I wanted something different.', 0),
    (t7, 'preparation', 'Node.js + Express + PostgreSQL stack. Built a full SaaS clone (Notion-like). Contributed to an open source project with 2k GitHub stars. LeetCode 200 problems.', 1),
    (t7, 'timeline',    'Month 1-4: Backend fundamentals. Month 5-8: Projects + open source. Month 9-10: Applied via AngelList, LinkedIn, referrals. Month 11-12: CRED process.', 2),
    (t7, 'outcome',     'Backend Engineer at CRED, Payments team. 20 LPA. Got the referral through a Twitter DM to a CRED engineer who had seen my open source contribution.', 3),
    (t7, 'advice',      'Twitter/X is underrated for job hunting. Engage with engineers at companies you want to join. One genuine connection beats 100 cold applications.', 4);

  -- Thread 8: Non-CS (Maths) → Data Analyst (Paytm)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t8, p8, 'B.Sc Maths to Data Analyst at Paytm — statistics was my superpower',
          'published', 'Data Analyst', 'Data Analytics', 'Pune University', 'tier2', 10, true, now() - interval '6 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t8, 'background',  'B.Sc Mathematics from Pune University. Strong stats background but zero industry experience. Realised data analytics was a natural fit.', 0),
    (t8, 'preparation', 'SQL (Mode Analytics tutorial), Python (pandas + seaborn), Tableau. Built 3 dashboards on public datasets. Did Google Data Analytics certificate.', 1),
    (t8, 'timeline',    'Month 1-3: SQL + Python basics. Month 4-6: Tableau + case studies. Month 7-8: Portfolio + applications. Month 9-10: Paytm interview process.', 2),
    (t8, 'outcome',     'Data Analyst at Paytm, Growth team. 11 LPA. The stats background meant I could explain A/B test results better than most CS candidates.', 3),
    (t8, 'advice',      'If you have a maths background, lean into it hard. Statistics + SQL + one visualisation tool is enough to land your first DA role.', 4);

  -- Thread 9: Tier-3 off-campus → Infosys (small city)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t9, p9, 'From Bhilai to Bengaluru — my off-campus Infosys journey from a Tier-3 city',
          'published', 'Software Engineer', 'Computer Science', 'CSVTU Bhilai', 'tier3', 8, true, now() - interval '7 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t9, 'background',  'CSVTU Bhilai, Chhattisgarh. Small city, limited exposure. No senior to guide me. Found out about off-campus drives through a Facebook group.', 0),
    (t9, 'preparation', 'InfyTQ platform for Infosys prep. Aptitude + verbal + coding. Practiced 50 previous year questions. Basic Java + DBMS revision.', 1),
    (t9, 'timeline',    'Month 1-2: InfyTQ certification. Month 3-4: Applied via off-campus portal. Month 5: Online test. Month 6: HR round. Month 7-8: Joining formalities.', 2),
    (t9, 'outcome',     'Systems Engineer at Infosys, Bengaluru. 3.6 LPA. First person from my college batch to get a Bengaluru placement. Now mentoring juniors.', 3),
    (t9, 'advice',      'Off-campus drives are real and accessible. Follow Infosys, TCS, Wipro career pages. The InfyTQ certification genuinely helps. Don''t wait for on-campus.', 4);

  -- Thread 10: Non-CS (Civil) → UX Designer (Zomato)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t10, p10, 'Civil Engineer to UX Designer at Zomato — design thinking saved my career',
          'published', 'UX Designer', 'Design', 'Osmania University Hyderabad', 'tier2', 18, true, now() - interval '8 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t10, 'background',  'Civil Engineering from Osmania University. Hated site visits. Loved sketching and spatial thinking. Discovered UX through a Google UX Design certificate ad.', 0),
    (t10, 'preparation', 'Google UX Design Certificate (Coursera). Figma from scratch. Redesigned 5 popular apps as case studies. Got feedback on Dribbble and ADPList.', 1),
    (t10, 'timeline',    'Month 1-4: UX fundamentals + Figma. Month 5-9: Case studies + portfolio. Month 10-14: Freelance projects (2 clients). Month 15-18: Full-time applications.', 2),
    (t10, 'outcome',     'UX Designer at Zomato, Dining Out team. 14 LPA. Civil engineering spatial thinking actually helped with information architecture and user flows.', 3),
    (t10, 'advice',      'Your portfolio is everything in design. 3 deep case studies beat 10 shallow ones. Show your thinking process, not just the final screens.', 4);

end $$;

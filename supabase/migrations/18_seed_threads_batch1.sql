-- Seed: Batch 1 — 4 pioneer threads (SWE, Data Science, Product, Domain Switch)
-- Run AFTER all schema migrations. Uses a seed pioneer user.
-- Replace <PIONEER_USER_ID_1..4> with real auth.users UUIDs before running in production.
-- For local dev, these UUIDs are stable placeholders.

do $$
declare
  p1 uuid := 'a1000000-0000-0000-0000-000000000001';
  p2 uuid := 'a1000000-0000-0000-0000-000000000002';
  p3 uuid := 'a1000000-0000-0000-0000-000000000003';
  p4 uuid := 'a1000000-0000-0000-0000-000000000004';
  t1 uuid := gen_random_uuid();
  t2 uuid := gen_random_uuid();
  t3 uuid := gen_random_uuid();
  t4 uuid := gen_random_uuid();
begin

  -- Seed pioneer users (idempotent)
  insert into users (id, name, role, college, college_tier, city, domain, target_role)
  values
    (p1, 'Aarav Sharma',   'pioneer', 'LNCT Bhopal',        'tier3', 'Bhopal',   'Computer Science', 'SWE at Amazon'),
    (p2, 'Rohan Verma',    'pioneer', 'Fergusson College',  'tier3', 'Pune',     'Physics',          'Data Scientist at Swiggy'),
    (p3, 'Priya Krishnan', 'pioneer', 'NIT Trichy',         'tier2', 'Chennai',  'Mechanical',       'Product Manager at Flipkart'),
    (p4, 'Sneha Iyer',     'pioneer', 'Amity University',   'tier2', 'Noida',    'Electronics',      'SDE-2 at Microsoft')
  on conflict (id) do nothing;

  -- Thread 1: SWE placement (Tier-3 → Amazon)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t1, p1, 'How I cracked Amazon SDE from a Tier-3 college with zero referrals',
          'published', 'SWE at Amazon', 'Computer Science', 'LNCT Bhopal', 'tier3', 14, true, now() - interval '2 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t1, 'background',  'I graduated from LNCT Bhopal in 2023 with a 7.4 CGPA. No internship, no referral, no coaching. Just a laptop and YouTube.', 0),
    (t1, 'preparation', 'Spent 8 months on DSA — Striver''s A2Z sheet, 250+ LeetCode problems. Focused on arrays, trees, graphs, and DP. Mock interviews on Pramp every weekend.', 1),
    (t1, 'timeline',    'Month 1-3: Basics. Month 4-6: Medium problems daily. Month 7-8: Hard problems + system design basics. Month 9: Applied to 40 companies via LinkedIn Easy Apply.', 2),
    (t1, 'outcome',     'Got OA from Amazon in month 10. Cleared all 3 rounds. Offer: SDE-1, Hyderabad. Package: 26 LPA. Key insight: consistency beats coaching.', 3),
    (t1, 'advice',      'Don''t wait for a referral. Apply cold. Your GitHub and LeetCode profile IS your resume. Tier doesn''t matter at the OA stage.', 4);

  -- Thread 2: Data Science (Non-CS → Swiggy)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t2, p2, 'Non-CS to Data Scientist at Swiggy — my 18-month Kaggle-first journey',
          'published', 'Data Scientist', 'Data Science', 'Fergusson College Pune', 'tier3', 18, true, now() - interval '1 day');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t2, 'background',  'B.Sc Physics from Fergusson College, Pune. No coding background. Discovered data science through a YouTube rabbit hole in 2022.', 0),
    (t2, 'preparation', 'Started with Python basics (CS50P), then moved to pandas, numpy, matplotlib. Completed Andrew Ng''s ML course. Did 12 Kaggle competitions in 6 months.', 1),
    (t2, 'timeline',    'Month 1-4: Python + stats fundamentals. Month 5-9: ML algorithms + Kaggle. Month 10-14: SQL, A/B testing, product analytics. Month 15-18: Job hunt.', 2),
    (t2, 'outcome',     'Landed Data Analyst role at a startup first, then lateral move to Swiggy as Data Scientist after 8 months. Total journey: 18 months from zero.', 3),
    (t2, 'advice',      'Kaggle is your portfolio. One silver medal is worth more than 10 certificates. Learn SQL early — every DS interview has SQL.', 4);

  -- Thread 3: Product Management (Mechanical → Flipkart PM)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t3, p3, 'Mechanical engineer to PM at Flipkart — no MBA, no IIT, just structured thinking',
          'published', 'Product Manager', 'Product Management', 'NIT Trichy', 'tier2', 20, true, now() - interval '3 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t3, 'background',  'Mechanical Engineering from NIT Trichy. Worked 2 years as a manufacturing engineer. Realised I was more excited about the product roadmap than the factory floor.', 0),
    (t3, 'preparation', 'Read "Inspired" by Marty Cagan, "Cracking the PM Interview". Built 3 side projects with user research. Wrote product teardowns on LinkedIn weekly.', 1),
    (t3, 'timeline',    'Month 1-6: PM fundamentals + side projects. Month 7-12: APM applications (rejected 8 times). Month 13-18: Joined a startup as APM. Month 19-20: Flipkart lateral.', 2),
    (t3, 'outcome',     'PM-1 at Flipkart, Grocery vertical. The manufacturing background actually helped — I understood supply chain constraints better than CS grads.', 3),
    (t3, 'advice',      'Your non-CS background is a differentiator, not a handicap. Find the intersection of your domain expertise and product thinking. That''s your moat.', 4);

  -- Thread 4: Domain Switch (Electronics → Microsoft SDE)
  insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values (t4, p4, 'ECE to SDE-2 at Microsoft — how I switched domains without a CS degree',
          'published', 'SDE-2 at Microsoft', 'Computer Science', 'Amity University Noida', 'tier2', 16, true, now() - interval '4 days');

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t4, 'background',  'Electronics & Communication Engineering from Amity. Had basic C programming knowledge. Switched after seeing my ECE batchmates struggle for core jobs.', 0),
    (t4, 'preparation', 'Self-taught Java via NPTEL. Completed GeeksForGeeks DSA course. Built 2 full-stack projects (Spring Boot + React). Contributed to 3 open source repos.', 1),
    (t4, 'timeline',    'Month 1-5: Java + OOP + DSA basics. Month 6-10: Projects + LeetCode 150. Month 11-14: Applied to 60+ companies. Month 15: Microsoft OA. Month 16: Offer.', 2),
    (t4, 'outcome',     'SDE-1 at a product startup first, then SDE-2 at Microsoft after 2 years. The domain switch took 16 months of focused effort.', 3),
    (t4, 'advice',      'ECE to SDE is very doable. Focus on one language deeply. Projects matter more than your degree. Microsoft values problem-solving over pedigree.', 4);

end $$;

-- Seed: Batch 4 — Pan India pioneer journeys
-- File: 22_seed_threads_batch4.sql
-- Run AFTER previous seed migrations

do $$
declare
  p16 uuid := 'a1000000-0000-0000-0000-000000000016';
  p17 uuid := 'a1000000-0000-0000-0000-000000000017';
  p18 uuid := 'a1000000-0000-0000-0000-000000000018';
  p19 uuid := 'a1000000-0000-0000-0000-000000000019';
  p20 uuid := 'a1000000-0000-0000-0000-000000000020';

  t16 uuid := gen_random_uuid();
  t17 uuid := gen_random_uuid();
  t18 uuid := gen_random_uuid();
  t19 uuid := gen_random_uuid();
  t20 uuid := gen_random_uuid();

begin

  insert into users (id, name, role, college, college_tier, city, domain, target_role)
  values
    (p16, 'Rahul Yadav',      'pioneer', 'IET Lucknow',                    'tier2', 'Lucknow',     'Computer Science', 'SDE at Atlassian'),
    (p17, 'Anjali Menon',     'pioneer', 'CUSAT Kerala',                   'tier2', 'Kochi',       'Information Technology', 'Backend Engineer at Freshworks'),
    (p18, 'Sai Teja Reddy',   'pioneer', 'JNTU Hyderabad',                 'tier2', 'Hyderabad',   'Electronics', 'SDE at Amazon'),
    (p19, 'Nithya Raman',     'pioneer', 'PSG College of Technology',      'tier2', 'Coimbatore',  'Mathematics', 'Data Analyst at Deloitte'),
    (p20, 'Ritika Sharma',    'pioneer', 'JECRC University Jaipur',        'tier3', 'Jaipur',      'Civil Engineering', 'UX Designer at Swiggy')
  on conflict (id) do nothing;

  -- Thread 16 : Uttar Pradesh
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t16,
    p16,
    'From Lucknow to Atlassian — my backend engineering journey through open source',
    'published',
    'SDE at Atlassian',
    'Software Engineering',
    'IET Lucknow',
    'tier2',
    14,
    true,
    now() - interval '1 day'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t16, 'background',
    'I studied Computer Science at IET Lucknow. Most students focused only on placements, but I became interested in backend systems and scalable applications.',
    0),

    (t16, 'preparation',
    'Learned Java, Spring Boot and PostgreSQL. I also contributed to open source repositories and solved around 300 DSA problems.',
    1),

    (t16, 'timeline',
    'Month 1-5: DSA + Java fundamentals. Month 6-9: Backend projects. Month 10-12: Open source contributions. Month 13-14: Interviews and offer.',
    2),

    (t16, 'outcome',
    'Received an SDE offer from Atlassian. The interview discussions mostly revolved around project architecture and debugging approaches.',
    3),

    (t16, 'advice',
    'Open source work helps a lot because it shows collaboration and real engineering exposure beyond tutorials.',
    4);

  -- Thread 17 : Kerala
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t17,
    p17,
    'Kerala to Freshworks — how I became a backend engineer without expensive coaching',
    'published',
    'Backend Engineer',
    'Backend Development',
    'CUSAT Kerala',
    'tier2',
    13,
    true,
    now() - interval '2 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t17, 'background',
    'I always enjoyed problem solving and APIs during college. I wanted to work on backend systems that support real-world products.',
    0),

    (t17, 'preparation',
    'Focused on Java, Spring Boot, SQL and REST APIs. Built authentication systems and deployment pipelines for practice.',
    1),

    (t17, 'timeline',
    'Month 1-4: Java + DSA. Month 5-8: Backend projects. Month 9-11: SQL + system design basics. Month 12-13: Job applications.',
    2),

    (t17, 'outcome',
    'Joined Freshworks as a Backend Engineer. The deployed API projects helped me stand out during technical interviews.',
    3),

    (t17, 'advice',
    'Backend development is not just coding rounds. Learn debugging, databases and API optimisation deeply.',
    4);

  -- Thread 18 : Telangana
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t18,
    p18,
    'From Telugu medium student to Amazon SDE — my consistency-first journey',
    'published',
    'SDE at Amazon',
    'Software Engineering',
    'JNTU Hyderabad',
    'tier2',
    16,
    true,
    now() - interval '3 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t18, 'background',
    'Coming from a Telugu medium background, I initially lacked confidence in communication and coding interviews.',
    0),

    (t18, 'preparation',
    'Solved over 400 LeetCode problems and built backend projects using Java and Spring Boot.',
    1),

    (t18, 'timeline',
    'Month 1-5: DSA basics. Month 6-10: Advanced problem solving. Month 11-13: Projects and mock interviews. Month 14-16: Amazon interview process.',
    2),

    (t18, 'outcome',
    'Cracked Amazon SDE interviews and received an offer after multiple rounds focusing on DSA and low-level design.',
    3),

    (t18, 'advice',
    'Communication improves with exposure. Keep attending interviews instead of waiting to become perfect.',
    4);

  -- Thread 19 : Tamil Nadu
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t19,
    p19,
    'Mathematics student to Deloitte Data Analyst — turning statistics into a career',
    'published',
    'Data Analyst',
    'Data Analytics',
    'PSG College of Technology',
    'tier2',
    10,
    true,
    now() - interval '4 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t19, 'background',
    'I enjoyed statistics and analytical thinking during college, which naturally pushed me toward analytics roles.',
    0),

    (t19, 'preparation',
    'Learned SQL, Power BI, Excel and Python. Built dashboards using real-world datasets and practiced case studies.',
    1),

    (t19, 'timeline',
    'Month 1-3: SQL + Excel. Month 4-6: Power BI dashboards. Month 7-8: Python analytics projects. Month 9-10: Interviews.',
    2),

    (t19, 'outcome',
    'Joined Deloitte as a Data Analyst. My dashboard storytelling and statistics background helped during interviews.',
    3),

    (t19, 'advice',
    'Analytics interviews are not only technical. Learn to explain insights in a simple business-oriented way.',
    4);

  -- Thread 20 : Rajasthan
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t20,
    p20,
    'Civil Engineering to UX Design at Swiggy — how creativity changed my career path',
    'published',
    'UX Designer',
    'Design',
    'JECRC University Jaipur',
    'tier3',
    15,
    true,
    now() - interval '5 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t20, 'background',
    'I studied Civil Engineering but always enjoyed design, sketching and user experience more than core subjects.',
    0),

    (t20, 'preparation',
    'Learned Figma, UX principles and design systems. Created redesign case studies for popular apps and shared them online.',
    1),

    (t20, 'timeline',
    'Month 1-4: UX basics + Figma. Month 5-9: Portfolio projects. Month 10-12: Freelance work. Month 13-15: Applications and interviews.',
    2),

    (t20, 'outcome',
    'Joined Swiggy as a UX Designer. My portfolio and detailed case studies became the strongest part of my application.',
    3),

    (t20, 'advice',
    'In design, your portfolio matters more than your degree. Show your complete thinking process, not only final screens.',
    4);

end $$;
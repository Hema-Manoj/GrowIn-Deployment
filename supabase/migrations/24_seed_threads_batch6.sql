-- Seed: Batch 6 — Pan India pioneer journeys
-- File: 24_seed_threads_batch6.sql
-- Run AFTER previous seed migrations

do $$
declare
  p26 uuid := 'a1000000-0000-0000-0000-000000000026';
  p27 uuid := 'a1000000-0000-0000-0000-000000000027';
  p28 uuid := 'a1000000-0000-0000-0000-000000000028';
  p29 uuid := 'a1000000-0000-0000-0000-000000000029';
  p30 uuid := 'a1000000-0000-0000-0000-000000000030';

  t26 uuid := gen_random_uuid();
  t27 uuid := gen_random_uuid();
  t28 uuid := gen_random_uuid();
  t29 uuid := gen_random_uuid();
  t30 uuid := gen_random_uuid();

begin

  insert into users (id, name, role, college, college_tier, city, domain, target_role)
  values
    (p26, 'Arvind Narula',    'pioneer', 'Thapar Institute',                'tier2', 'Patiala',       'Computer Science', 'DevOps Engineer at Oracle'),
    (p27, 'Sanjana Patil',    'pioneer', 'PCCOE Pune',                      'tier2', 'Pune',          'Information Technology', 'QA Engineer at BrowserStack'),
    (p28, 'Mohit Sahu',       'pioneer', 'KIIT University',                 'tier2', 'Bhubaneswar',   'Electronics', 'Data Engineer at Flipkart'),
    (p29, 'Farheen Ali',      'pioneer', 'Aligarh Muslim University',       'tier2', 'Aligarh',       'Commerce', 'Product Analyst at Groww'),
    (p30, 'Darshan Gowda',    'pioneer', 'RV College of Engineering',       'tier1', 'Bengaluru',     'Mechanical', 'Mobile App Developer at Swiggy')
  on conflict (id) do nothing;

  -- Thread 26 : Punjab
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t26,
    p26,
    'From college Linux labs to Oracle — my DevOps engineering journey',
    'published',
    'DevOps Engineer at Oracle',
    'Cloud & DevOps',
    'Thapar Institute',
    'tier2',
    12,
    true,
    now() - interval '1 day'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t26, 'background',
    'I became interested in automation and Linux systems during college lab sessions and slowly moved toward DevOps.',
    0),

    (t26, 'preparation',
    'Learned Linux, Docker, Kubernetes and AWS basics. Built CI/CD pipelines and practiced deployments using personal projects.',
    1),

    (t26, 'timeline',
    'Month 1-3: Linux + networking. Month 4-7: Docker + AWS. Month 8-10: Kubernetes + CI/CD. Month 11-12: Interviews.',
    2),

    (t26, 'outcome',
    'Joined Oracle as a DevOps Engineer after demonstrating deployment workflows and automation projects.',
    3),

    (t26, 'advice',
    'DevOps becomes easier when you learn by deploying real applications instead of only studying theory.',
    4);

  -- Thread 27 : Maharashtra
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t27,
    p27,
    'Breaking into QA engineering through automation testing and Selenium',
    'published',
    'QA Engineer at BrowserStack',
    'Quality Assurance',
    'PCCOE Pune',
    'tier2',
    10,
    true,
    now() - interval '2 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t27, 'background',
    'Initially I thought QA only meant manual testing, but automation testing completely changed my perspective.',
    0),

    (t27, 'preparation',
    'Learned Selenium, Java and API testing using Postman. Practiced writing automation scripts and test cases regularly.',
    1),

    (t27, 'timeline',
    'Month 1-3: Manual testing basics. Month 4-6: Selenium automation. Month 7-8: API testing. Month 9-10: Interviews.',
    2),

    (t27, 'outcome',
    'Started working at BrowserStack as a QA Engineer focused on automation workflows.',
    3),

    (t27, 'advice',
    'Automation testing is a strong technical field. Learn scripting and debugging deeply to stand out.',
    4);

  -- Thread 28 : Odisha
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t28,
    p28,
    'ECE student to Data Engineer at Flipkart — learning big data from scratch',
    'published',
    'Data Engineer at Flipkart',
    'Data Engineering',
    'KIIT University',
    'tier2',
    15,
    true,
    now() - interval '3 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t28, 'background',
    'I initially explored analytics but became more interested in data pipelines and large-scale systems.',
    0),

    (t28, 'preparation',
    'Focused on SQL, Python, Spark and ETL workflows. Built mini data pipeline projects using public datasets.',
    1),

    (t28, 'timeline',
    'Month 1-4: SQL + Python. Month 5-8: ETL projects. Month 9-12: Spark + cloud basics. Month 13-15: Interviews.',
    2),

    (t28, 'outcome',
    'Joined Flipkart as a Data Engineer after multiple rounds focused on SQL optimisation and system understanding.',
    3),

    (t28, 'advice',
    'Data engineering requires strong fundamentals in SQL and data handling. Practice building pipelines regularly.',
    4);

  -- Thread 29 : Uttar Pradesh
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t29,
    p29,
    'Commerce student to Product Analyst — combining analytics with business thinking',
    'published',
    'Product Analyst at Groww',
    'Product Analytics',
    'Aligarh Muslim University',
    'tier2',
    11,
    true,
    now() - interval '4 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t29, 'background',
    'I always liked understanding how apps grow and retain users, which made product analytics interesting to me.',
    0),

    (t29, 'preparation',
    'Learned SQL, Excel, Mixpanel basics and dashboard analysis. Worked on product case studies and funnel analysis.',
    1),

    (t29, 'timeline',
    'Month 1-3: SQL + Excel. Month 4-7: Product analytics concepts. Month 8-9: Dashboards and case studies. Month 10-11: Interviews.',
    2),

    (t29, 'outcome',
    'Joined Groww as a Product Analyst after demonstrating strong analytical reasoning and communication skills.',
    3),

    (t29, 'advice',
    'Product analytics is about understanding user behaviour. Learn to connect numbers with product decisions.',
    4);

  -- Thread 30 : Karnataka
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t30,
    p30,
    'Mechanical engineering to mobile app development — building Android apps with Flutter',
    'published',
    'Mobile App Developer at Swiggy',
    'Mobile Development',
    'RV College of Engineering',
    'tier1',
    13,
    true,
    now() - interval '5 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t30, 'background',
    'I started app development as a hobby during college and slowly realised I enjoyed building mobile products more than core engineering.',
    0),

    (t30, 'preparation',
    'Learned Flutter, Firebase and REST APIs. Built food delivery and productivity apps while improving UI performance.',
    1),

    (t30, 'timeline',
    'Month 1-4: Dart + Flutter basics. Month 5-8: Mobile app projects. Month 9-11: Firebase + APIs. Month 12-13: Interviews.',
    2),

    (t30, 'outcome',
    'Joined Swiggy as a Mobile App Developer. Interviewers focused heavily on app architecture and performance optimisation.',
    3),

    (t30, 'advice',
    'Mobile development skills improve fastest when you continuously build and publish working applications.',
    4);

end $$;
-- Seed: Batch 5 — Pan India pioneer journeys
-- File: 23_seed_threads_batch5.sql
-- Run AFTER previous seed migrations

do $$
declare
  p21 uuid := 'a1000000-0000-0000-0000-000000000021';
  p22 uuid := 'a1000000-0000-0000-0000-000000000022';
  p23 uuid := 'a1000000-0000-0000-0000-000000000023';
  p24 uuid := 'a1000000-0000-0000-0000-000000000024';
  p25 uuid := 'a1000000-0000-0000-0000-000000000025';

  t21 uuid := gen_random_uuid();
  t22 uuid := gen_random_uuid();
  t23 uuid := gen_random_uuid();
  t24 uuid := gen_random_uuid();
  t25 uuid := gen_random_uuid();

begin

  insert into users (id, name, role, college, college_tier, city, domain, target_role)
  values
    (p21, 'Harsh Gupta',      'pioneer', 'MNNIT Allahabad',             'tier2', 'Prayagraj', 'Computer Science', 'Full Stack Developer at Razorpay'),
    (p22, 'Keerthana Balan',  'pioneer', 'Anna University',             'tier2', 'Chennai',   'Electronics', 'Cloud Engineer at Accenture'),
    (p23, 'Faizan Khan',      'pioneer', 'Jamia Hamdard',               'tier2', 'Delhi',     'Information Technology', 'Cybersecurity Analyst at Deloitte'),
    (p24, 'Neha Kulkarni',    'pioneer', 'Mumbai University',           'tier2', 'Mumbai',    'Commerce', 'Business Analyst at PhonePe'),
    (p25, 'Vamsi Krishna',    'pioneer', 'Andhra University',           'tier2', 'Visakhapatnam', 'Mechanical', 'Frontend Engineer at Meesho')
  on conflict (id) do nothing;

  -- Thread 21 : Uttar Pradesh
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t21,
    p21,
    'From Prayagraj to Razorpay — how side projects helped me crack full stack roles',
    'published',
    'Full Stack Developer at Razorpay',
    'Web Development',
    'MNNIT Allahabad',
    'tier2',
    12,
    true,
    now() - interval '1 day'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t21, 'background',
    'I always enjoyed building products more than solving theoretical assignments during college.',
    0),

    (t21, 'preparation',
    'Learned MERN stack, authentication systems and deployment workflows. Built multiple end-to-end applications and hosted them publicly.',
    1),

    (t21, 'timeline',
    'Month 1-4: JavaScript + React. Month 5-7: Backend APIs. Month 8-10: Full stack projects. Month 11-12: Interviews.',
    2),

    (t21, 'outcome',
    'Joined Razorpay as a Full Stack Developer. Recruiters were mainly interested in deployed products and real use cases.',
    3),

    (t21, 'advice',
    'Try to build projects solving actual problems around you instead of cloning tutorial applications.',
    4);

  -- Thread 22 : Tamil Nadu
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t22,
    p22,
    'ECE graduate to Cloud Engineer — my transition into AWS and DevOps',
    'published',
    'Cloud Engineer at Accenture',
    'Cloud Computing',
    'Anna University',
    'tier2',
    11,
    true,
    now() - interval '2 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t22, 'background',
    'I studied Electronics Engineering but became interested in cloud platforms and automation during my final year.',
    0),

    (t22, 'preparation',
    'Focused on Linux, AWS services, Docker and CI/CD basics. Practiced deployments using personal projects.',
    1),

    (t22, 'timeline',
    'Month 1-3: Linux + networking. Month 4-6: AWS fundamentals. Month 7-9: Docker + CI/CD. Month 10-11: Certification and interviews.',
    2),

    (t22, 'outcome',
    'Received a Cloud Engineer role at Accenture after demonstrating deployment pipelines and AWS knowledge.',
    3),

    (t22, 'advice',
    'Cloud roles require hands-on exposure. Small deployment projects teach more than only certification preparation.',
    4);

  -- Thread 23 : Delhi
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t23,
    p23,
    'How I entered cybersecurity through CTFs and practical learning',
    'published',
    'Cybersecurity Analyst at Deloitte',
    'Cybersecurity',
    'Jamia Hamdard',
    'tier2',
    14,
    true,
    now() - interval '3 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t23, 'background',
    'Cybersecurity initially felt confusing because there were too many domains, but I became interested after participating in beginner CTF challenges.',
    0),

    (t23, 'preparation',
    'Learned networking, Linux, OWASP basics and ethical hacking concepts. Practiced on TryHackMe and Hack The Box.',
    1),

    (t23, 'timeline',
    'Month 1-4: Networking + Linux. Month 5-8: Web security basics. Month 9-11: CTF practice. Month 12-14: Applications and interviews.',
    2),

    (t23, 'outcome',
    'Started working as a Cybersecurity Analyst at Deloitte. Practical labs and security write-ups became useful during interviews.',
    3),

    (t23, 'advice',
    'Cybersecurity is best learned practically. Consistent hands-on practice matters more than memorising theory.',
    4);

  -- Thread 24 : Maharashtra
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t24,
    p24,
    'Commerce graduate to Business Analyst at PhonePe — learning analytics from scratch',
    'published',
    'Business Analyst at PhonePe',
    'Business Analytics',
    'Mumbai University',
    'tier2',
    9,
    true,
    now() - interval '4 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t24, 'background',
    'Coming from a commerce background, I wanted a role combining business understanding with analytical decision-making.',
    0),

    (t24, 'preparation',
    'Learned Excel, SQL, Power BI and business case analysis. Worked on dashboard projects using open datasets.',
    1),

    (t24, 'timeline',
    'Month 1-2: Excel + SQL. Month 3-5: Power BI dashboards. Month 6-7: Business case studies. Month 8-9: Interviews.',
    2),

    (t24, 'outcome',
    'Joined PhonePe as a Business Analyst. My ability to explain insights clearly helped during interviews.',
    3),

    (t24, 'advice',
    'Analytical roles require communication skills as much as technical skills. Learn how to present insights effectively.',
    4);

  -- Thread 25 : Andhra Pradesh
  insert into threads
  (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
  values
  (
    t25,
    p25,
    'Mechanical engineering to frontend development — building my career through React',
    'published',
    'Frontend Engineer at Meesho',
    'Frontend Development',
    'Andhra University',
    'tier2',
    13,
    true,
    now() - interval '5 days'
  );

  insert into thread_sections (thread_id, section_type, content, order_index) values
    (t25, 'background',
    'I realised during college that I enjoyed designing interfaces and building web applications more than core mechanical subjects.',
    0),

    (t25, 'preparation',
    'Started with HTML, CSS and JavaScript before moving into React and TypeScript. Built responsive projects and deployed them online.',
    1),

    (t25, 'timeline',
    'Month 1-4: Frontend basics. Month 5-8: React projects. Month 9-11: TypeScript + APIs. Month 12-13: Applications and interviews.',
    2),

    (t25, 'outcome',
    'Joined Meesho as a Frontend Engineer. My portfolio projects became the strongest part of my resume.',
    3),

    (t25, 'advice',
    'Frontend development is highly skill-based. A strong portfolio can compensate for a non-CS background.',
    4);

end $$;
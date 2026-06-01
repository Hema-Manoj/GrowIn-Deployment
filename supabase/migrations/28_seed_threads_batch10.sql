-- 28_seed_threads_batch10.sql


do $$
declare
  p37 uuid := 'a1000000-0000-0000-0000-000000000037';
  p38 uuid := 'a1000000-0000-0000-0000-000000000038';
  p39 uuid := 'a1000000-0000-0000-0000-000000000039';
  p40 uuid := 'a1000000-0000-0000-0000-000000000040';

  t37 uuid := gen_random_uuid();
  t38 uuid := gen_random_uuid();
  t39 uuid := gen_random_uuid();
  t40 uuid := gen_random_uuid();
begin

insert into users (id, name, role, college, college_tier, city, domain, target_role)
values
  (p37, 'Mohammed Irfan', 'pioneer', 'BMS College of Engineering', 'tier2', 'Bengaluru', 'Computer Science', 'Backend Engineer at PhonePe'),
  (p38, 'Shruthi Nair', 'pioneer', 'TKM College of Engineering', 'tier2', 'Kollam', 'Artificial Intelligence', 'ML Engineer at Meesho'),
  (p39, 'Pranav Kulkarni', 'pioneer', 'MIT WPU', 'tier2', 'Pune', 'Cybersecurity', 'Security Engineer at IBM'),
  (p40, 'Deepika Yadav', 'pioneer', 'Chandigarh University', 'tier2', 'Chandigarh', 'Design', 'Product Designer at CRED')
on conflict (id) do nothing;

-- Thread 37
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t37, p37,
'Backend engineering clicked for me when frontend stopped being fun',
'published',
'Backend Engineer at PhonePe',
'Backend Development',
'BMS College of Engineering',
'tier2',
13,
true,
now() - interval '1 day');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t37, 'background', 'I initially learned React but slowly became more interested in APIs and databases.', 0),
(t37, 'preparation', 'Focused on Java, Spring Boot, PostgreSQL and distributed systems basics.', 1),
(t37, 'timeline', 'Month 1-5: Backend basics. Month 6-9: APIs + databases. Month 10-12: Scalable systems concepts. Month 13: PhonePe interviews.', 2),
(t37, 'outcome', 'Joined PhonePe backend team working on transaction systems.', 3),
(t37, 'advice', 'Backend engineering rewards strong fundamentals and patience.', 4);

-- Thread 38
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t38, p38,
'From AI curiosity to ML Engineer at Meesho',
'published',
'ML Engineer at Meesho',
'Machine Learning',
'TKM College of Engineering',
'tier2',
16,
true,
now() - interval '2 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t38, 'background', 'I got interested in recommendation systems while exploring ecommerce apps.', 0),
(t38, 'preparation', 'Learned Python, TensorFlow and recommendation algorithms. Built mini ecommerce recommendation projects.', 1),
(t38, 'timeline', 'Month 1-4: Python + ML basics. Month 5-9: Deep learning. Month 10-13: Recommendation systems. Month 14-16: Interviews.', 2),
(t38, 'outcome', 'Joined Meesho as ML Engineer in personalization team.', 3),
(t38, 'advice', 'Applied ML projects help recruiters understand your practical skills faster.', 4);

-- Thread 39
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t39, p39,
'CTFs and labs helped me land a Security Engineer role at IBM',
'published',
'Security Engineer at IBM',
'Cybersecurity',
'MIT WPU',
'tier2',
11,
true,
now() - interval '3 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t39, 'background', 'I loved solving security challenges and participating in capture-the-flag competitions.', 0),
(t39, 'preparation', 'Practiced web security, penetration testing and SIEM tools using labs and online environments.', 1),
(t39, 'timeline', 'Month 1-3: Networking + Linux. Month 4-7: Security tools. Month 8-10: CTFs + projects. Month 11: IBM process.', 2),
(t39, 'outcome', 'Joined IBM as Security Engineer focusing on SOC operations.', 3),
(t39, 'advice', 'Hands-on labs matter more than memorising cybersecurity theory.', 4);

-- Thread 40
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t40, p40,
'How freelancing helped me become a Product Designer at CRED',
'published',
'Product Designer at CRED',
'Product Design',
'Chandigarh University',
'tier2',
14,
true,
now() - interval '4 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t40, 'background', 'I started with graphic design but slowly moved into UX and product design.', 0),
(t40, 'preparation', 'Learned Figma, user research and interaction design. Took freelance projects from startups.', 1),
(t40, 'timeline', 'Month 1-4: UI basics. Month 5-8: UX process + case studies. Month 9-12: Freelance projects. Month 13-14: CRED interviews.', 2),
(t40, 'outcome', 'Joined CRED as Product Designer after showcasing real startup case studies.', 3),
(t40, 'advice', 'Real client work builds stronger portfolios than redesigning random apps.', 4);

end $$;
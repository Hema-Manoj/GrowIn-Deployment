-- 27_seed_threads_batch9.sql


do $$
declare
  p33 uuid := 'a1000000-0000-0000-0000-000000000033';
  p34 uuid := 'a1000000-0000-0000-0000-000000000034';
  p35 uuid := 'a1000000-0000-0000-0000-000000000035';
  p36 uuid := 'a1000000-0000-0000-0000-000000000036';

  t33 uuid := gen_random_uuid();
  t34 uuid := gen_random_uuid();
  t35 uuid := gen_random_uuid();
  t36 uuid := gen_random_uuid();
begin

insert into users (id, name, role, college, college_tier, city, domain, target_role)
values
  (p33, 'Vigneshwaran S', 'pioneer', 'Kongu Engineering College', 'tier2', 'Erode', 'Computer Science', 'SRE at Adobe'),
  (p34, 'Neha Kapoor', 'pioneer', 'Delhi Technological University', 'tier1', 'Delhi', 'Information Technology', 'Software Engineer at Atlassian'),
  (p35, 'Ashwin Babu', 'pioneer', 'Government Engineering College Thrissur', 'tier2', 'Thrissur', 'Electronics', 'Embedded Engineer at Qualcomm'),
  (p36, 'Likitha Reddy', 'pioneer', 'VNR VJIET', 'tier2', 'Hyderabad', 'Computer Science', 'Full Stack Developer at Razorpay')
on conflict (id) do nothing;

-- Thread 33
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t33, p33,
'How Linux and networking helped me become an SRE at Adobe',
'published',
'SRE at Adobe',
'Site Reliability Engineering',
'Kongu Engineering College',
'tier2',
15,
true,
now() - interval '2 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t33, 'background', 'I enjoyed debugging servers more than building frontend projects during college.', 0),
(t33, 'preparation', 'Focused on Linux internals, networking, Docker, Kubernetes and monitoring tools like Grafana.', 1),
(t33, 'timeline', 'Month 1-5: Linux + networking. Month 6-10: Containers + cloud. Month 11-13: Monitoring tools. Month 14-15: Adobe interviews.', 2),
(t33, 'outcome', 'Joined Adobe as Site Reliability Engineer handling cloud infrastructure reliability.', 3),
(t33, 'advice', 'Strong fundamentals in networking and Linux can open doors beyond regular software roles.', 4);

-- Thread 34
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t34, p34,
'Why solving real problems mattered more than solving 1000 LeetCode questions',
'published',
'Software Engineer at Atlassian',
'Software Development',
'Delhi Technological University',
'tier1',
10,
true,
now() - interval '3 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t34, 'background', 'I realised companies cared more about impact-driven projects than copied tutorial apps.', 0),
(t34, 'preparation', 'Built developer productivity tools and collaborated with open source communities.', 1),
(t34, 'timeline', 'Month 1-4: Strong DSA basics. Month 5-7: Open source + projects. Month 8-9: System design basics. Month 10: Offer.', 2),
(t34, 'outcome', 'Received Atlassian software engineer offer through campus hiring.', 3),
(t34, 'advice', 'Balanced preparation beats obsession over only coding platforms.', 4);

-- Thread 35
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t35, p35,
'My journey from ECE labs to Qualcomm embedded systems',
'published',
'Embedded Engineer at Qualcomm',
'Embedded Systems',
'Government Engineering College Thrissur',
'tier2',
18,
true,
now() - interval '4 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t35, 'background', 'I always enjoyed working with microcontrollers and hardware debugging.', 0),
(t35, 'preparation', 'Learned C deeply, RTOS concepts and ARM architecture. Built IoT projects using ESP32.', 1),
(t35, 'timeline', 'Month 1-6: C programming + electronics basics. Month 7-12: RTOS + projects. Month 13-18: Embedded interview prep.', 2),
(t35, 'outcome', 'Joined Qualcomm as Embedded Software Engineer.', 3),
(t35, 'advice', 'Embedded systems still has huge opportunities for students who enjoy low-level programming.', 4);

-- Thread 36
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t36, p36,
'From hackathons to Full Stack Developer at Razorpay',
'published',
'Full Stack Developer at Razorpay',
'Full Stack Development',
'VNR VJIET',
'tier2',
12,
true,
now() - interval '5 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t36, 'background', 'Hackathons introduced me to real-world development pressure and teamwork.', 0),
(t36, 'preparation', 'Worked on MERN stack projects, payment integrations and backend APIs.', 1),
(t36, 'timeline', 'Month 1-4: Frontend basics. Month 5-8: Backend + databases. Month 9-11: Hackathons + deployment. Month 12: Razorpay interviews.', 2),
(t36, 'outcome', 'Joined Razorpay as Full Stack Developer after performing well in a hackathon-driven hiring round.', 3),
(t36, 'advice', 'Hackathons are underrated for networking and practical learning.', 4);

end $$;
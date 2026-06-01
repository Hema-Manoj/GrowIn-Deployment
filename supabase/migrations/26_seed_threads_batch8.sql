-- 25_seed_threads_batch7.sql
-- Pan-India pioneer stories batch 7

do $$
declare
  p25 uuid := 'a1000000-0000-0000-0000-000000000025';
  p26 uuid := 'a1000000-0000-0000-0000-000000000026';
  p27 uuid := 'a1000000-0000-0000-0000-000000000027';
  p28 uuid := 'a1000000-0000-0000-0000-000000000028';

  t25 uuid := gen_random_uuid();
  t26 uuid := gen_random_uuid();
  t27 uuid := gen_random_uuid();
  t28 uuid := gen_random_uuid();
begin

insert into users (id, name, role, college, college_tier, city, domain, target_role)
values
  (p25, 'Rahul Menon', 'pioneer', 'CUSAT', 'tier2', 'Kochi', 'Computer Science', 'Cloud Engineer at Oracle'),
  (p26, 'Harini Subramani', 'pioneer', 'PSG College of Technology', 'tier2', 'Coimbatore', 'Information Technology', 'SDE at Freshworks'),
  (p27, 'Sai Teja', 'pioneer', 'KL University', 'tier2', 'Vijayawada', 'Electronics', 'DevOps Engineer at Zoho'),
  (p28, 'Naveen Kumar', 'pioneer', 'SRM University AP', 'tier2', 'Guntur', 'Computer Science', 'Android Developer at Swiggy')
on conflict (id) do nothing;

-- Thread 25
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t25, p25,
'How I became a Cloud Engineer at Oracle after learning AWS from YouTube',
'published',
'Cloud Engineer at Oracle',
'Cloud Computing',
'CUSAT',
'tier2',
14,
true,
now() - interval '2 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t25, 'background', 'I studied at CUSAT, Kochi. During COVID I started exploring cloud because deployment always confused me while building projects.', 0),
(t25, 'preparation', 'Learned Linux, networking basics, AWS EC2, S3, IAM and Docker through YouTube and free labs. Later completed Terraform basics.', 1),
(t25, 'timeline', 'Month 1-4: Linux + AWS basics. Month 5-8: Docker + CI/CD. Month 9-12: Projects + certifications. Month 13-14: Oracle interview process.', 2),
(t25, 'outcome', 'Joined Oracle as Associate Cloud Engineer. The hands-on deployment projects became the main discussion during interviews.', 3),
(t25, 'advice', 'Cloud is one field where practical work matters more than CGPA. Deploy projects publicly and document everything on GitHub.', 4);

-- Thread 26
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t26, p26,
'From small React projects to SDE at Freshworks',
'published',
'SDE at Freshworks',
'Frontend Development',
'PSG College of Technology',
'tier2',
11,
true,
now() - interval '3 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t26, 'background', 'I was interested in UI design more than competitive coding. Started building frontend clones during second year.', 0),
(t26, 'preparation', 'Focused heavily on React, Next.js and TypeScript. Built productivity apps and wrote technical blogs on Medium.', 1),
(t26, 'timeline', 'Month 1-3: JavaScript fundamentals. Month 4-7: React ecosystem. Month 8-10: Projects + interview prep. Month 11: Freshworks offer.', 2),
(t26, 'outcome', 'Received SDE offer from Freshworks Chennai. Recruiters specifically discussed my deployed portfolio apps.', 3),
(t26, 'advice', 'Frontend development rewards consistency. Build polished projects instead of unfinished big ideas.', 4);

-- Thread 27
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t27, p27,
'ECE graduate to DevOps Engineer at Zoho without coding rounds fear',
'published',
'DevOps Engineer at Zoho',
'DevOps',
'KL University',
'tier2',
13,
true,
now() - interval '4 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t27, 'background', 'I came from ECE background and initially struggled with DSA. I realised infrastructure and automation interested me more.', 0),
(t27, 'preparation', 'Learned Bash scripting, Docker, Jenkins and Kubernetes. Created CI/CD pipelines for personal projects.', 1),
(t27, 'timeline', 'Month 1-5: Linux + scripting. Month 6-9: Docker + Jenkins. Month 10-12: Kubernetes + AWS. Month 13: Zoho interviews.', 2),
(t27, 'outcome', 'Joined Zoho as DevOps Engineer. My Kubernetes deployment demo became the highlight of the interview.', 3),
(t27, 'advice', 'Not every tech role requires being a DSA expert. Infrastructure and automation roles are growing rapidly.', 4);

-- Thread 28
insert into threads
(id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t28, p28,
'How I became an Android Developer through open source contributions',
'published',
'Android Developer at Swiggy',
'Mobile Development',
'SRM University AP',
'tier2',
16,
true,
now() - interval '5 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t28, 'background', 'I loved Android customization and started learning Kotlin out of curiosity during first year.', 0),
(t28, 'preparation', 'Built multiple Android apps using Kotlin and Jetpack Compose. Contributed bug fixes to open source Android libraries.', 1),
(t28, 'timeline', 'Month 1-6: Android basics. Month 7-10: Advanced architecture + Firebase. Month 11-14: Open source contributions. Month 15-16: Job interviews.', 2),
(t28, 'outcome', 'Joined Swiggy as Android Developer. Open source GitHub activity helped me stand out during resume shortlisting.', 3),
(t28, 'advice', 'Mobile development portfolios should include polished UI and production-level app architecture.', 4);

end $$;
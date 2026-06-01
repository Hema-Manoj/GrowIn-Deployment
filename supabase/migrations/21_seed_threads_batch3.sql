-- Seed: Batch 3 — South Indian Tech Profiles (Tamil Nadu, Kerala, Telangana, Andhra)
-- Run AFTER previous seed migrations

do $$
declare
  p11 uuid := 'a1000000-0000-0000-0000-000000000011';
  p12 uuid := 'a1000000-0000-0000-0000-000000000012';
  p13 uuid := 'a1000000-0000-0000-0000-000000000013';
  p14 uuid := 'a1000000-0000-0000-0000-000000000014';
  p15 uuid := 'a1000000-0000-0000-0000-000000000015';
  p16 uuid := 'a1000000-0000-0000-0000-000000000016';

  t11 uuid := gen_random_uuid();
  t12 uuid := gen_random_uuid();
  t13 uuid := gen_random_uuid();
  t14 uuid := gen_random_uuid();
  t15 uuid := gen_random_uuid();
  t16 uuid := gen_random_uuid();

begin

insert into users (id, name, role, college, college_tier, city, domain, target_role)
values
  (p11, 'Hari Krishnan', 'pioneer', 'PSG College of Technology', 'tier2', 'Coimbatore', 'Computer Science', 'Backend Engineer at Zoho'),
  (p12, 'Anjali Menon', 'pioneer', 'CUSAT', 'tier2', 'Kochi', 'Cybersecurity', 'Security Engineer at TCS'),
  (p13, 'Sai Teja Reddy', 'pioneer', 'JNTU Hyderabad', 'tier2', 'Hyderabad', 'DevOps', 'Cloud Engineer at Oracle'),
  (p14, 'Keerthana V', 'pioneer', 'Sri Krishna College of Engineering', 'tier3', 'Salem', 'Frontend Development', 'Frontend Engineer at Freshworks'),
  (p15, 'Nikhil Varma', 'pioneer', 'Andhra University', 'tier2', 'Vizag', 'Data Science', 'ML Engineer at Fractal Analytics'),
  (p16, 'Fathima Shirin', 'pioneer', 'Government Engineering College Thrissur', 'tier2', 'Thrissur', 'UI/UX Design', 'Product Designer at Swiggy')
on conflict (id) do nothing;

-- Thread 11
insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t11, p11, 'How I got into Zoho as a Backend Engineer from Coimbatore',
'published', 'Backend Engineer', 'Software Engineering', 'PSG College of Technology', 'tier2', 13, true, now() - interval '2 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t11, 'background', 'I studied in Coimbatore and most students around me were preparing for service companies. During second year I became interested in backend systems after building a small inventory project for my uncle’s business. Internet resources became my primary source of learning because college curriculum felt outdated.', 0),
(t11, 'preparation', 'I focused heavily on Java, Spring Boot, databases, and API development. Alongside that I practiced DSA consistently and solved around 300 problems across LeetCode and GeeksForGeeks. I also built two production-style projects with authentication and caching.', 1),
(t11, 'timeline', 'The first few months were spent rebuilding fundamentals because my programming basics were weak. Later I shifted into backend-heavy projects and mock interviews. The final phase was mostly debugging practice, database optimization, and system design basics.', 2),
(t11, 'outcome', 'I received an interview opportunity through an off-campus coding challenge and eventually joined Zoho as a Backend Engineer. The backend projects played a much bigger role than my CGPA during interviews.', 3),
(t11, 'advice', 'Students from smaller cities should stop underestimating themselves. Product companies care more about practical skills than polished resumes. Focus deeply on one stack and document your learning publicly.', 4);

-- Thread 12
insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t12, p12, 'Cybersecurity journey from Kerala to TCS Security Team',
'published', 'Security Engineer', 'Cybersecurity', 'CUSAT', 'tier2', 15, true, now() - interval '3 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t12, 'background', 'I grew up in Kochi and initially had no idea cybersecurity could become a full-time career. During college I attended a small ethical hacking workshop which completely changed my direction. Most learning happened through online labs because our syllabus barely covered practical security concepts.', 0),
(t12, 'preparation', 'I focused on Linux, networking, SIEM basics, and TryHackMe labs. Later I started participating in beginner CTF events and documenting vulnerabilities I found in intentionally vulnerable applications.', 1),
(t12, 'timeline', 'Initially I struggled with networking concepts and Linux commands. After building stronger fundamentals, I became more comfortable with practical labs and security analysis. The final stage involved interview preparation and learning how to explain incidents clearly.', 2),
(t12, 'outcome', 'I joined TCS as a Security Analyst and later transitioned internally into a more hands-on blue team security role. My practical lab experience mattered much more than certifications alone.', 3),
(t12, 'advice', 'Cybersecurity rewards curiosity and consistency more than expensive certifications. Spend more time practicing than watching tutorials endlessly.', 4);

-- Thread 13
insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t13, p13, 'From Hyderabad startup intern to Oracle Cloud Engineer',
'published', 'Cloud Engineer', 'DevOps', 'JNTU Hyderabad', 'tier2', 14, true, now() - interval '1 day');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t13, 'background', 'I started my career through a small startup internship in Hyderabad where I handled deployment issues and server crashes almost every week. That exposure made me interested in infrastructure and cloud systems instead of pure development.', 0),
(t13, 'preparation', 'I focused on Linux, Docker, AWS basics, CI/CD pipelines, and Kubernetes fundamentals. Instead of only studying theory, I recreated deployment pipelines locally and intentionally broke things to understand debugging.', 1),
(t13, 'timeline', 'The early stage was mostly scripting and Linux fundamentals. Later I shifted heavily into cloud infrastructure and containerization. During the final phase I prepared for cloud interviews and worked on deployment-focused portfolio projects.', 2),
(t13, 'outcome', 'I received an Oracle Cloud interview through LinkedIn networking and eventually secured a Cloud Engineer role. My debugging stories during interviews became a major differentiator.', 3),
(t13, 'advice', 'DevOps is not about memorizing tools. Learn systems thinking and debugging deeply because real-world infrastructure constantly breaks in unexpected ways.', 4);

-- Thread 14
insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t14, p14, 'Tier-3 college to Freshworks frontend engineer',
'published', 'Frontend Engineer', 'Frontend Development', 'Sri Krishna College of Engineering', 'tier3', 12, true, now() - interval '5 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t14, 'background', 'I came from a Tamil-medium schooling background and initially struggled with English communication during engineering. Most students around me targeted support roles, but I became interested in frontend development after building simple web pages during lockdown.', 0),
(t14, 'preparation', 'I learned HTML, CSS, JavaScript, React, and TypeScript mainly through free resources. I also rebuilt popular websites for practice and uploaded everything consistently on GitHub.', 1),
(t14, 'timeline', 'The first phase was focused on JavaScript fundamentals because I found asynchronous concepts difficult. Later I started building portfolio projects and participating in hackathons. The final months were dedicated to interview preparation and improving communication confidence.', 2),
(t14, 'outcome', 'I secured a frontend engineering role at Freshworks through an off-campus hiring challenge. Recruiters appreciated my portfolio consistency more than academic performance.', 3),
(t14, 'advice', 'Frontend development is one of the most accessible tech fields for self-taught learners today. Build projects publicly and stop waiting until you feel fully ready.', 4);

-- Thread 15
insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t15, p15, 'Andhra University graduate to ML Engineer',
'published', 'ML Engineer', 'Data Science', 'Andhra University', 'tier2', 17, true, now() - interval '4 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t15, 'background', 'I always enjoyed mathematics more than competitive coding. During final year I discovered machine learning through a cricket analytics project and slowly became obsessed with predictive modeling.', 0),
(t15, 'preparation', 'I focused on Python, SQL, machine learning fundamentals, and Kaggle competitions. Later I built NLP and recommendation-system projects using public datasets.', 1),
(t15, 'timeline', 'The first phase was mostly statistics and Python basics. After that I became deeply involved in projects and case studies. During the final phase I focused on interview preparation and business-oriented problem solving.', 2),
(t15, 'outcome', 'I joined Fractal Analytics as an ML Engineer after multiple failed interviews. The recommendation-system project on my portfolio became the biggest discussion point during technical rounds.', 3),
(t15, 'advice', 'Do not rush into deep learning without understanding statistics and ML basics properly. Strong foundations make advanced concepts much easier later.', 4);

-- Thread 16
insert into threads (id, pioneer_id, title, status, target_role, domain, college, college_tier, timeline_months, is_visible, published_at)
values
(t16, p16, 'Kerala engineering student to Product Designer at Swiggy',
'published', 'Product Designer', 'UI/UX Design', 'Government Engineering College Thrissur', 'tier2', 16, true, now() - interval '2 days');

insert into thread_sections (thread_id, section_type, content, order_index) values
(t16, 'background', 'I studied engineering mainly because it felt like the safest option, but I always enjoyed sketching, storytelling, and visual thinking more than technical subjects. During the pandemic I discovered product design through YouTube creators.', 0),
(t16, 'preparation', 'I learned Figma, UX research, wireframing, and case-study storytelling through online communities and redesign challenges. I also worked on freelance projects for small businesses to gain practical experience.', 1),
(t16, 'timeline', 'The beginning was confusing because I consumed too many tutorials without building anything. Later I focused on portfolio quality and user research depth. The final phase involved mock interviews and improving storytelling during presentations.', 2),
(t16, 'outcome', 'I eventually joined Swiggy as a Product Designer after several portfolio iterations and freelance projects. The hiring team appreciated my ability to explain design decisions clearly.', 3),
(t16, 'advice', 'In design careers, communication matters almost as much as visual skill. Learn to explain why you made certain decisions instead of only showcasing polished screens.', 4);

end $$;s
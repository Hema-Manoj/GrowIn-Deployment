-- TABLES

-- users
create table users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  avatar_url text,
  role user_role not null default 'learner',
  college text,
  college_tier college_tier_enum,
  city text,
  domain text,
  target_role text,
  context_embedding vector(1536),
  recruiter_visible boolean not null default false,
  pioneer_score numeric(10,2) not null default 0,
  created_at timestamptz not null default now()
);

-- threads
create table threads (
  id uuid primary key default uuid_generate_v4(),
  pioneer_id uuid not null references users(id) on delete cascade,
  title text not null,
  status thread_status not null default 'draft',
  target_role text,
  target_company_type text,
  domain text,
  college text,
  college_tier college_tier_enum,
  timeline_months int,
  freshness_score int not null default 100,
  is_visible boolean not null default false,
  search_vector tsvector,
  thread_summary bytea,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- thread_sections
create table thread_sections (
  id uuid primary key default uuid_generate_v4(),
  thread_id uuid not null references threads(id) on delete cascade,
  section_type text not null,
  content text not null,
  embedding vector(1536),
  order_index int not null default 0,
  created_at timestamptz not null default now()
);

-- thread_questions
create table thread_questions (
  id uuid primary key default uuid_generate_v4(),
  thread_id uuid not null references threads(id) on delete cascade,
  asker_id uuid not null references users(id) on delete cascade,
  question text not null,
  ai_answer text,
  pioneer_answer text,
  status question_status not null default 'pending',
  ai_answer_rating ai_answer_rating not null default 'not_rated',
  created_at timestamptz not null default now(),
  pioneer_answered_at timestamptz
);

-- skillsets
create table skillsets (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  category text,
  created_at timestamptz not null default now()
);

-- user_skillsets
create table user_skillsets (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  skillset_id uuid not null references skillsets(id) on delete cascade,
  source skillset_source not null default 'self_declared',
  proficiency text,
  created_at timestamptz not null default now(),
  unique (user_id, skillset_id)
);

-- thread_skillsets
create table thread_skillsets (
  id uuid primary key default uuid_generate_v4(),
  thread_id uuid not null references threads(id) on delete cascade,
  skillset_id uuid not null references skillsets(id) on delete cascade,
  is_gap boolean not null default false,
  created_at timestamptz not null default now(),
  unique (thread_id, skillset_id)
);

-- follows
create table follows (
  id uuid primary key default uuid_generate_v4(),
  follower_id uuid not null references users(id) on delete cascade,
  pioneer_id uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (follower_id, pioneer_id),
  check (follower_id <> pioneer_id)
);

-- bookmarks
create table bookmarks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  thread_id uuid not null references threads(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, thread_id)
);

-- reactions
create table reactions(
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  thread_id uuid not null references threads(id) on delete cascade,
  type reaction_type not null,
  created_at timestamptz not null default now(),
  unique (user_id, thread_id, type)
);

-- pioneer_scores  (event ledger – sum = users.pioneer_score)
create table pioneer_scores (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  event_type score_event_type not null,
  delta numeric(8,2) not null,
  reference_id uuid,
  created_at timestamptz not null default now()
);

-- notifications
create table notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  type notification_type not null,
  payload jsonb not null default '{}',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- gap_consensus_cache
create table gap_consensus_cache (
  id uuid primary key default uuid_generate_v4(),
  cache_key text not null unique,
  target_role text not null,
  college_tier college_tier_enum,
  gaps jsonb not null default '[]',
  strategies jsonb not null default '[]',
  thread_ids_used uuid[] not null default '{}',
  synthesised_at timestamptz not null default now(),
  expires_at timestamptz not null
);


-- resource_recommendations
create table resource_recommendations (
  id uuid primary key default uuid_generate_v4(),
  thread_id uuid not null references threads(id) on delete cascade,
  skillset_id uuid references skillsets(id) on delete set null,
  gap_description text,
  resource_type resource_type not null default 'course',
  resource_title text not null,
  resource_url text,
  resource_platform text,
  relevance_note text,
  created_at timestamptz not null default now()
);
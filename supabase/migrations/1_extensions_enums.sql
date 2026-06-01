-- GrowIn – Initial Supabase Schema

-- Extensions
create extension if not exists "uuid-ossp";
create extension if not exists vector;
create extension if not exists pg_trgm;

-- ENUMS
create type user_role as enum ('learner', 'pioneer');
create type college_tier_enum as enum ('tier1', 'tier2', 'tier3');
create type thread_status as enum ('draft', 'published', 'archived');
create type question_status as enum ('pending', 'ai_answered', 'pioneer_answered', 'closed');
create type ai_answer_rating as enum ('helpful', 'unhelpful', 'not_rated');
create type reaction_type as enum ('like','insightful', 'relatable', 'saved_my_day','must_read');
create type score_event_type as enum (
  'thread_published',
  'question_answered',
  'reaction_received',
  'follower_gained',
  'thread_bookmarked'
);
create type notification_type as enum (
  'new_follower',
  'new_question',
  'question_answered',
  'reaction',
  'bookmark',
  'score_milestone'
);
create type resource_type as enum ('course', 'article', 'video', 'book', 'tool', 'other');
create type skillset_source as enum ('self_declared', 'ai_extracted', 'verified');

# GrowIn 🌱

## AI-Powered Career Discovery & Mentorship Platform

### CoachIn Hackathon 2026

### Subtheme: Career Discovery & Skill Building

GrowIn transforms career journeys into structured, searchable mentorship.

Instead of relying on cold outreach, generic learning paths, or luck-based networking, learners discover pioneers who started from similar backgrounds, explore their journeys, ask contextual questions, and receive personalized guidance synthesized from real experiences.

Our mission is simple:

> Make high-quality career guidance accessible to everyone, regardless of their starting point.

---

## The Problem

Millions of students and early-career professionals have ambitious goals but lack access to relevant mentorship.

Existing solutions often fall short.

AI-generated learning plans are often disconnected from real experiences.

Networking platforms require successful cold outreach and access to the right people.

Career blogs typically focus on outcomes rather than the struggles, setbacks, and decisions that shaped the journey.

Advice also becomes outdated as hiring processes and industry expectations evolve.

As a result, learners struggle to answer questions such as:

* What actually worked for someone from my background?
* What mistakes should I avoid?
* Which skills am I missing?
* Which advice is still relevant today?

---

## Our Solution

GrowIn converts individual career journeys into structured, discoverable knowledge.

Learners are matched with pioneers who share similar starting points and can explore how those pioneers achieved their goals.

The platform combines AI-powered discovery, contextual Q&A, freshness-aware ranking, and structured career storytelling to create a scalable mentorship ecosystem.

---

# Innovation Highlights

### 🎯 Background Matching Engine

Matches learners and pioneers based on:

* College tier
* Previous experience
* Domain background
* Geographic context
* Career trajectory

Rather than simply matching users by target role, GrowIn identifies people whose journeys are realistically transferable.

### ⏳ Temporal Decay Scoring

Career advice has a shelf life.

GrowIn assigns every journey a freshness score and prioritizes recent experiences so learners can focus on guidance that reflects current hiring trends and industry expectations.

### 🤖 AI-First Q&A

AI answers questions directly from thread context whenever possible.

Only unresolved questions are escalated to the pioneer, reducing repetitive mentorship effort while maintaining quality guidance.

### 📊 Gap Consensus Engine

Analyzes multiple successful journeys from similar backgrounds to identify:

* Common skill gaps
* Frequently overlooked challenges
* Successful preparation strategies
* High-impact learning patterns

Learners receive personalized recommendations instead of generic advice.

### 🧠 Intelligent Cue Extraction

During interviews, GrowIn identifies important signals from pioneer responses and generates dynamic follow-up questions.

This helps uncover struggles, turning points, setbacks, and lessons that are often missing from traditional career blogs and interview write-ups.

---

# User Journey

### Learner Flow

1. Sign in and complete onboarding

2. Define background, skills, target role, and career goals

3. Discover pioneers from similar starting points

4. Explore journeys and save relevant threads

5. Ask questions through AI-first Q&A engine

6. Receive personalized insights through the Gap Consensus Engine

7. Apply proven strategies to achieve career goals

### Pioneer Flow

1. Sign in as a Pioneer

2. Complete profile setup

3. Participate in a structured AI interview

4. Share experiences, failures, strategies, and advice

5. Review and publish generated thread

6. Answer escalated learner questions

7. Discover peers who had a similar journey as theirs

8. Build reputation and contribute back to the community

---

# Key Features

### Background Matching Engine

Matches learners with pioneers who share similar starting points rather than just similar goals.

### Discovery Feed

Browse relevant journeys ranked by similarity and freshness.

### Temporal Decay Scoring

Ensures recent and relevant experiences are prioritized.

### AI-First Q&A

Provides instant contextual answers before escalating questions to pioneers.

### Gap Consensus Engine

Synthesizes recurring insights and strategies from similar successful journeys.

### AI Interview System

Transforms conversations into structured career stories.

### Intelligent Cue Extraction

Generates deeper follow-up questions based on interview responses.

### Pioneer Leaderboard

Highlights impactful contributors and community leaders.

### Dashboards

Dedicated learner and pioneer dashboards for personalized experiences.

### Notifications System

Real-time updates for interactions, questions, and engagement.

---

# Seeded Ecosystem

To simulate a realistic mentorship network, GrowIn includes:

### 147 Career Journey Threads

### 753 Structured Thread Sections

### 61 Pioneer and Learner Profiles

Career journeys span multiple domains including:

* Software Engineering
* Data Science
* Product Management
* Domain Switches
* Off-Campus Placements
* Tier-3 College Success Stories

---

# Application Routes

| Route                | Description                       |
| -------------------- | --------------------------------- |
| `/`                  | Landing Page                      |
| `/onboarding`        | Learner Onboarding                |
| `/discovery`         | Background-Matched Discovery Feed |
| `/learner-dashboard` | Learner Dashboard                 |
| `/pioneer-dashboard` | Pioneer Dashboard                 |
| `/interview`         | AI Interview Experience           |
| `/thread`            | Thread Viewing                    |
| `/thread-preview`    | Thread Review Before Publishing   |
| `/leaderboard`       | Pioneer Leaderboard               |
| `/notifications`     | Notification Center               |
| `/profile`           | User Profile                      |
| `/settings`          | Account Settings                  |
| `/edit-profile`      | Profile Editing                   |
| `/learner-profile`   | Learner Profile                   |
| `/pioneer-profile`   | Pioneer Profile                   |
| `/select-role`       | Role Selection                    |
| `/dashboard`         | General Dashboard                 |

---

# Technical Architecture

## Frontend

* Next.js 16
* TypeScript
* Tailwind CSS

## Backend

* Next.js API Routes

## Database

* Supabase PostgreSQL
* pgvector

## Authentication

* Supabase Auth
* Google OAuth

## AI Stack

### Gemini

* Semantic embeddings
* Background matching pipeline

### Groq

* AI Interview Engine
* Gap Consensus Engine
* Thread preview generation

### pgvector

* Vector similarity search
* Semantic retrieval
* Background-aware discovery and ranking

## Deployment

* Vercel

---

# Why GrowIn Matters

Career success is often hidden inside personal experiences that never become accessible to others.

GrowIn transforms those experiences into structured knowledge, making mentorship scalable, searchable, and available to anyone regardless of their network, college, or background.

By connecting learners with pioneers who started where they did, GrowIn helps bridge the mentorship gap that exists for millions of aspiring professionals.

---

# Team Innovora

## Hema N M

Authentication & User Experience

* Google OAuth authentication
* Role selection workflows
* User onboarding
* User profiles and settings
* Pioneer dashboard
* AI-first Q&A workflow
* Route protection and access control

## Aditi Anil Pulikottil

AI Interview System & Thread Generation

* AI interview workflow design
* Cue extraction based interview engine
* Structured career journey generation
* Thread preview and editing
* Thread publishing workflow

## Sneha Mishra

Intelligence Systems & Backend Infrastructure

* Database architecture
* Vector search infrastructure
* Gemini embeddings pipeline
* Background Matching Engine
* Temporal Decay Scoring
* Gap Consensus Engine
* Thread preview generation
* Leaderboard ranking logic

## Bhumika Patrange

Discovery, Threads & Q&A Experience

* Discovery feed implementation
* Thread viewing experience
* Reactions and bookmarks
* Pioneer response system
* Leaderboard 

## Abisree Thangaraj

Product Experience, Notifications & Quality Assurance

* Landing page implementation
* Notification system
* Pioneer Score system
* Dataset seeding
* Quality assurance and testing


---

# Getting Started

## Clone the Repository

```bash
git clone <repository-url>
cd growin
npm install
```

## Configure Environment Variables

Create a `.env.local` file and add:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GOOGLE_API_KEY=
GROQ_API_KEY=
```

## Run the Application

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## Built for CoachIn Hackathon 2026

© 2026 Team Innovora. All rights reserved.

GrowIn was developed as part of the CoachIn Hackathon 2026 under the Career Discovery and Skill Building subtheme.

This repository, its source code, design assets, and project documentation are the intellectual property of Team Innovora and may not be reproduced, distributed, or used commercially without permission.

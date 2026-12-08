create table if not exists public.startups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text not null unique,
  industry text not null,
  description text not null,
  location text not null,
  company_stage text,
  careers_url text,
  source_url text not null,
  created_at timestamptz not null default now(),
  constraint startups_website_url check (website ~ '^https?://'),
  constraint startups_source_url check (source_url ~ '^https?://'),
  constraint startups_careers_url check (careers_url is null or careers_url ~ '^https?://')
);

create table if not exists public.founders (
  id uuid primary key default gen_random_uuid(),
  startup_id uuid not null references public.startups(id) on delete cascade,
  full_name text not null,
  designation text not null,
  professional_background text,
  linkedin_url text,
  email text,
  email_status text not null default 'unknown'
    check (email_status in ('unknown', 'unverified', 'verified')),
  source_url text not null,
  created_at timestamptz not null default now(),
  constraint founders_source_url check (source_url ~ '^https?://'),
  constraint founders_linkedin_url check (linkedin_url is null or linkedin_url ~ '^https?://'),
  constraint founders_email_status check (
    (email is null and email_status <> 'verified') or email is not null
  ),
  constraint founders_startup_full_name_unique unique (startup_id, full_name)
);

create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  education text,
  experience text,
  resume_text text,
  professional_interests text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.user_profiles(id) on delete cascade,
  skill_name text not null,
  constraint user_skills_profile_skill_unique unique (profile_id, skill_name)
);

create table if not exists public.email_drafts (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.founders(id) on delete cascade,
  profile_id uuid not null references public.user_profiles(id) on delete cascade,
  subject text not null,
  body text not null,
  status text not null default 'draft'
    check (status in ('draft', 'ready', 'sent', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.outreach (
  id uuid primary key default gen_random_uuid(),
  founder_id uuid not null references public.founders(id) on delete cascade,
  email_draft_id uuid references public.email_drafts(id) on delete set null,
  recipient_email text,
  sent_at timestamptz,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'replied', 'follow_up')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists startups_industry_idx on public.startups(industry);
create index if not exists startups_location_idx on public.startups(location);
create index if not exists founders_startup_id_idx on public.founders(startup_id);
create index if not exists founders_email_status_idx on public.founders(email_status);
create index if not exists user_skills_profile_id_idx on public.user_skills(profile_id);
create index if not exists email_drafts_founder_id_idx on public.email_drafts(founder_id);
create index if not exists email_drafts_profile_id_idx on public.email_drafts(profile_id);
create index if not exists outreach_founder_id_idx on public.outreach(founder_id);
create index if not exists outreach_email_draft_id_idx on public.outreach(email_draft_id);

alter table public.startups enable row level security;
alter table public.founders enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_skills enable row level security;
alter table public.email_drafts enable row level security;
alter table public.outreach enable row level security;

revoke all on public.startups, public.founders, public.user_profiles, public.user_skills,
  public.email_drafts, public.outreach from anon, authenticated;
grant select on public.startups to anon, authenticated;
grant select (id, startup_id, full_name, designation, professional_background, linkedin_url,
  email_status, source_url, created_at) on public.founders to anon, authenticated;

drop policy if exists "Public can read startup directory" on public.startups;
create policy "Public can read startup directory" on public.startups
  for select to anon, authenticated using (true);

drop policy if exists "Public can read founder directory" on public.founders;
create policy "Public can read founder directory" on public.founders
  for select to anon, authenticated using (true);

-- The personal-data tables deliberately have RLS enabled but no API grants or
-- policies until authentication and user ownership are implemented.

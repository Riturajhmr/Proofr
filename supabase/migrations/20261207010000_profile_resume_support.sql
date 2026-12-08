alter table public.user_profiles alter column full_name drop not null;
alter table public.user_profiles alter column email drop not null;
alter table public.user_profiles add column if not exists education_records jsonb not null default '[]'::jsonb;
alter table public.user_profiles add column if not exists experience_records jsonb not null default '[]'::jsonb;
alter table public.user_profiles add column if not exists projects jsonb not null default '[]'::jsonb;

create or replace function public.save_demo_profile(profile_payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  demo_id constant uuid := '00000000-0000-4000-8000-000000000001';
  skill_names text[];
begin
  if profile_payload->>'id' <> demo_id::text then
    raise exception 'Only the ReachForge demo profile can be saved.';
  end if;

  insert into public.user_profiles (
    id, full_name, email, education, experience, resume_text,
    professional_interests, education_records, experience_records, projects, updated_at
  ) values (
    demo_id,
    nullif(profile_payload->>'full_name', ''),
    nullif(profile_payload->>'email', ''),
    (profile_payload->'education_records')::text,
    (profile_payload->'experience_records')::text,
    nullif(profile_payload->>'resume_text', ''),
    nullif(profile_payload->>'professional_interests', ''),
    coalesce(profile_payload->'education_records', '[]'::jsonb),
    coalesce(profile_payload->'experience_records', '[]'::jsonb),
    coalesce(profile_payload->'projects', '[]'::jsonb),
    now()
  ) on conflict (id) do update set
    full_name = excluded.full_name,
    email = excluded.email,
    education = excluded.education,
    experience = excluded.experience,
    resume_text = excluded.resume_text,
    professional_interests = excluded.professional_interests,
    education_records = excluded.education_records,
    experience_records = excluded.experience_records,
    projects = excluded.projects,
    updated_at = now();

  select coalesce(array_agg(distinct trim(value)), '{}'::text[])
    into skill_names
    from jsonb_array_elements_text(coalesce(profile_payload->'skills', '[]'::jsonb)) as skill(value)
    where trim(value) <> '';

  delete from public.user_skills
    where profile_id = demo_id and not (skill_name = any(skill_names));

  insert into public.user_skills (profile_id, skill_name)
    select demo_id, unnest(skill_names)
    on conflict (profile_id, skill_name) do nothing;
end;
$$;

revoke all on function public.save_demo_profile(jsonb) from public, anon, authenticated;
grant execute on function public.save_demo_profile(jsonb) to service_role;

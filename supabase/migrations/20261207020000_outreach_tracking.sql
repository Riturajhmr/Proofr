-- Phase 6: track saved drafts and sandbox test sends without implying founder contact.
alter table public.outreach drop constraint if exists outreach_status_check;
update public.outreach set status = case status
  when 'sent' then 'archived'
  when 'follow_up' then 'archived'
  else status
end;
alter table public.outreach add constraint outreach_status_check
  check (status in ('draft', 'ready_to_test', 'test_sent', 'replied', 'archived'));

delete from public.outreach older using public.outreach newer
where older.email_draft_id = newer.email_draft_id
  and older.email_draft_id is not null
  and (older.updated_at, older.id) < (newer.updated_at, newer.id);

create unique index if not exists outreach_email_draft_id_unique
  on public.outreach(email_draft_id);

create or replace function public.sync_outreach_from_email_draft()
returns trigger language plpgsql as $$
begin
  insert into public.outreach as current_outreach(founder_id, email_draft_id, status, created_at, updated_at)
  values (new.founder_id, new.id, 'ready_to_test', new.created_at, new.updated_at)
  on conflict (email_draft_id) do update
    set founder_id = excluded.founder_id, updated_at = greatest(current_outreach.updated_at, excluded.updated_at);
  return new;
end;
$$;

create or replace function public.remove_outreach_for_deleted_draft()
returns trigger language plpgsql as $$
begin
  delete from public.outreach where email_draft_id = old.id;
  return old;
end;
$$;

drop trigger if exists email_drafts_sync_outreach on public.email_drafts;
create trigger email_drafts_sync_outreach after insert or update of founder_id, subject, body
  on public.email_drafts for each row execute function public.sync_outreach_from_email_draft();

drop trigger if exists email_drafts_remove_outreach on public.email_drafts;
create trigger email_drafts_remove_outreach before delete
  on public.email_drafts for each row execute function public.remove_outreach_for_deleted_draft();

insert into public.outreach(founder_id, email_draft_id, status, created_at, updated_at)
select founder_id, id,
  case status when 'sent' then 'archived' when 'ready' then 'ready_to_test' else 'draft' end,
  created_at, updated_at
from public.email_drafts
on conflict (email_draft_id) do nothing;

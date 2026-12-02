begin;

create schema audit_reference_private;
revoke all on schema audit_reference_private from public, anon, authenticated;
grant usage on schema audit_reference_private to service_role;

create table audit_reference_private.daily_account_quota (
  account_id uuid primary key references auth.users(id) on delete cascade,
  utc_day date not null,
  hits integer not null
);

create table audit_reference_private.daily_project_quota (
  singleton boolean primary key default true check (singleton),
  utc_day date not null,
  hits integer not null
);

alter table audit_reference_private.daily_account_quota enable row level security;
alter table audit_reference_private.daily_project_quota enable row level security;
grant select, insert, update on all tables in schema audit_reference_private to service_role;

create function public.reserve_audit_reference_request(account_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  today date := (statement_timestamp() at time zone 'UTC')::date;
begin
  insert into audit_reference_private.daily_account_quota as quota values ($1, today, 1)
  on conflict on constraint daily_account_quota_pkey do update
    set utc_day = excluded.utc_day,
        hits = case when quota.utc_day = excluded.utc_day then quota.hits + 1 else 1 end
    where quota.utc_day < excluded.utc_day
      or (quota.utc_day = excluded.utc_day and quota.hits < 12);
  if not found then
    return false;
  end if;

  insert into audit_reference_private.daily_project_quota as quota values (true, today, 1)
  on conflict on constraint daily_project_quota_pkey do update
    set utc_day = excluded.utc_day,
        hits = case when quota.utc_day = excluded.utc_day then quota.hits + 1 else 1 end
    where quota.utc_day < excluded.utc_day
      or (quota.utc_day = excluded.utc_day and quota.hits < 120);
  return found;
end;
$$;

revoke execute on function public.reserve_audit_reference_request(uuid)
  from public, anon, authenticated;
grant execute on function public.reserve_audit_reference_request(uuid) to service_role;

commit;

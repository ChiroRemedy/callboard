-- One person's roles and settings. Every row belongs to its owner's login and nobody else can read it.
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  project text not null default '',
  kind text not null default 'screen' check (kind in ('screen', 'theater')),
  format text not null default '',
  city text not null default '',
  how text not null default 'Online submission',
  union_status text not null default '',
  pay text not null default '',
  age_min smallint check (age_min between 0 and 120),
  age_max smallint check (age_max between 0 and 120),
  due_date date, due_time time,
  event_date date, event_time time,
  work_start date, work_end date,
  source text not null default '',
  url text not null default '' check (url = '' or url ~* '^https?://'),
  notes text not null default '' check (char_length(notes) <= 2000),
  tasks jsonb not null default '[]' check (jsonb_typeof(tasks) = 'array'),
  stage text not null default 'new' check (stage in ('new', 'submitted', 'callback', 'booked', 'passed', 'skipped')),
  stage_date date,
  skip_reason text,
  keep boolean not null default false,
  created_at timestamptz not null default now()
);
create index roles_user_id_idx on public.roles (user_id);

create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object')
);

alter table public.roles enable row level security;
alter table public.profiles enable row level security;
create policy "own roles" on public.roles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own profile" on public.profiles for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.roles, public.profiles from anon;
grant select, insert, update, delete on public.roles, public.profiles to authenticated;

-- Only invited emails can have an account, whatever the sign-up setting says.
create schema if not exists private;
revoke all on schema private from public;
create table private.allowed_emails (email text primary key check (email = lower(email)));
alter table private.allowed_emails enable row level security;

create function private.check_allowed_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.allowed_emails a where a.email = lower(new.email)) then
    raise exception 'This email has not been invited';
  end if;
  return new;
end $$;
revoke all on function private.check_allowed_email() from public;
create trigger only_invited_emails before insert or update of email on auth.users
  for each row execute function private.check_allowed_email();

-- The daily check-in calls this. It returns nothing personal.
create function public.ping() returns boolean language sql stable security invoker set search_path = '' as $$ select true $$;
revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

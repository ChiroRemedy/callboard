-- Casting office, takes, what was worn and sent, and the dates a role changed status.
alter table public.roles add column extra jsonb not null default '{}' check (jsonb_typeof(extra) = 'object');

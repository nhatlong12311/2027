-- Already applied to cghtubmhuvlksdpaxwfx only.
create table public.pharmadesk_access(user_id uuid primary key references auth.users(id) on delete restrict,active boolean not null default false,approved_at timestamptz,check(not active or approved_at is not null));
create table public.pharmadesk_workspace(user_id uuid primary key references public.pharmadesk_access(user_id) on delete restrict,version bigint not null default 1 check(version>0),payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=52428800),updated_at timestamptz not null default now());
alter table public.pharmadesk_access enable row level security;
alter table public.pharmadesk_workspace enable row level security;
revoke all on public.pharmadesk_access,public.pharmadesk_workspace from public,anon,authenticated;
grant select,insert,update,delete on public.pharmadesk_access,public.pharmadesk_workspace to service_role;

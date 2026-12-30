create table public.repair_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) <= 200),
  email text not null check (char_length(email) <= 320),
  pen text check (char_length(pen) <= 200),
  service text check (char_length(service) <= 100),
  problem text not null check (char_length(problem) <= 5000),
  status text not null default 'Received',
  created_at timestamptz not null default now()
);
alter table public.repair_requests enable row level security;
revoke all on public.repair_requests from anon, authenticated;
grant select on public.repair_requests to authenticated;
grant insert (name, email, pen, service, problem) on public.repair_requests to authenticated;
create policy "read own" on public.repair_requests for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own" on public.repair_requests for insert to authenticated with check ((select auth.uid()) = user_id);

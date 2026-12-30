-- Run once, after schema.sql
alter table public.repair_requests alter column user_id drop not null;
alter table public.repair_requests add column reply text, add column replied_at timestamptz;
alter table public.repair_requests drop constraint repair_requests_service_check;
alter table public.repair_requests add check (char_length(service) <= 1000);
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
create function public.is_admin() returns boolean language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant insert (name, email, pen, service, problem) on public.repair_requests to anon;
grant update (status) on public.repair_requests to authenticated;
drop policy "add own" on public.repair_requests;
create policy "add" on public.repair_requests for insert to anon, authenticated with check (user_id is not distinct from auth.uid());
create policy "admin read" on public.repair_requests for select to authenticated using (public.is_admin());
create policy "admin update" on public.repair_requests for update to authenticated using (public.is_admin()) with check (public.is_admin());

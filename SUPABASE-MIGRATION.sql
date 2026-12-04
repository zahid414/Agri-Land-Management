-- Agri-Land Management: demo table + version-checked private sync.
-- Safe to run repeatedly. The app uses only the Supabase publishable key.

alter table public.farm_data
  add column if not exists version bigint not null default 1;

create table if not exists public.farm_demo (
  id boolean primary key default true check (id = true),
  owner_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.farm_demo enable row level security;

drop policy if exists "Public can read enabled farm demo" on public.farm_demo;
create policy "Public can read enabled farm demo"
on public.farm_demo for select to anon
using (is_public = true);

drop policy if exists "Signed-in users can read enabled demo or their own demo settings" on public.farm_demo;
create policy "Signed-in users can read enabled demo or their own demo settings"
on public.farm_demo for select to authenticated
using (is_public = true or (select auth.uid()) = owner_id);

drop policy if exists "Owner can create farm demo" on public.farm_demo;
create policy "Owner can create farm demo"
on public.farm_demo for insert to authenticated
with check ((select auth.uid()) = owner_id);

drop policy if exists "Owner can update farm demo" on public.farm_demo;
create policy "Owner can update farm demo"
on public.farm_demo for update to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

grant select on public.farm_demo to anon, authenticated;
grant insert, update on public.farm_demo to authenticated;

-- Seed the separate demo row from the existing farm record, but keep it private.
insert into public.farm_demo (id, owner_id, data, is_public, updated_at)
select true, user_id, data, false, now()
from public.farm_data
where user_id = '27d9a387-161b-4dd1-97cc-27bd19c00673'
on conflict (id) do nothing;

create or replace function public.sync_my_farm(p_data jsonb, p_expected_version bigint)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.farm_data%rowtype;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select * into v_row from public.farm_data where user_id = v_uid for update;
  if not found then
    if coalesce(p_expected_version, 0) <> 0 then
      return jsonb_build_object('status','conflict','version',0);
    end if;
    insert into public.farm_data(user_id,data,updated_at,version)
    values(v_uid,coalesce(p_data,'{}'::jsonb),now(),1)
    returning * into v_row;
    return jsonb_build_object('status','saved','version',v_row.version,'updated_at',v_row.updated_at);
  end if;
  if v_row.version <> coalesce(p_expected_version, -1) then
    return jsonb_build_object('status','conflict','version',v_row.version,'updated_at',v_row.updated_at);
  end if;
  update public.farm_data
     set data=coalesce(p_data,'{}'::jsonb), updated_at=now(), version=version+1
   where user_id=v_uid returning * into v_row;
  return jsonb_build_object('status','saved','version',v_row.version,'updated_at',v_row.updated_at);
end;
$$;

revoke all on function public.sync_my_farm(jsonb,bigint) from public, anon;
grant execute on function public.sync_my_farm(jsonb,bigint) to authenticated;

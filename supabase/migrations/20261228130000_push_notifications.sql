-- =============================================================================
-- 20261228130000_push_notifications.sql
--
-- Push notifications for the mobile app.
--
--   device_push_tokens     one row per device, readable and deletable by its owner only
--   register_push_token()  the only way to add a token
--   dispatch_push()        trigger on notifications and messages; calls the
--                          `push-dispatch` edge function through pg_net
--
-- OFF BY DEFAULT: without the two vault secrets below the trigger does nothing, so
-- local, CI and hosted databases work the same until keys are configured.
--   push_dispatch_url      full URL of the edge function
--   push_dispatch_secret   shared secret, also set as PUSH_DISPATCH_SECRET there
--
-- PRIVACY: only the recipient id and the event kind leave the database. Message text
-- never goes to the push provider.
--
-- Also extends account_deletion_manifest() with the four tables added after it was
-- last written (workout_sessions, mesocycles, progression_decisions,
-- device_push_tokens): 17 -> 21.
-- =============================================================================

create extension if not exists pg_net;

create table if not exists public.device_push_tokens (
  id         uuid        primary key default gen_random_uuid(),
  user_id    uuid        not null references public.profiles (id) on delete cascade,
  token      text        not null,
  platform   text        not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint device_push_tokens_token_uniq   unique (token),
  constraint device_push_tokens_token_chk    check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,100}\]$'),
  constraint device_push_tokens_platform_chk check (platform in ('ios', 'android'))
);

comment on table public.device_push_tokens is
  'Cihaz başına push adresi. Yalnızca sahibi okur ve siler; ekleme register_push_token() ile yapılır.';

create index if not exists device_push_tokens_user_idx on public.device_push_tokens (user_id);

revoke all on public.device_push_tokens from anon, authenticated;
grant select, insert, update, delete on public.device_push_tokens to authenticated;
grant all on public.device_push_tokens to service_role;

alter table public.device_push_tokens enable row level security;
alter table public.device_push_tokens force  row level security;

drop policy if exists device_push_tokens_select on public.device_push_tokens;
create policy device_push_tokens_select on public.device_push_tokens
  for select to authenticated using (user_id = auth.uid());

drop policy if exists device_push_tokens_delete on public.device_push_tokens;
create policy device_push_tokens_delete on public.device_push_tokens
  for delete to authenticated using (user_id = auth.uid());

drop policy if exists mfa_aal2_gate on public.device_push_tokens;
create policy mfa_aal2_gate on public.device_push_tokens
  as restrictive for all to authenticated
  using      (not (select public.is_coach()) or (select auth.jwt() ->> 'aal') = 'aal2')
  with check (not (select public.is_coach()) or (select auth.jwt() ->> 'aal') = 'aal2');

drop policy if exists account_active_gate on public.device_push_tokens;
create policy account_active_gate on public.device_push_tokens
  as restrictive for all to authenticated
  using      ((select public.is_active_user()))
  with check ((select public.is_active_user()));

-- SECURITY DEFINER because a phone can change hands: the token then has to move from
-- the previous user, whose row the new user cannot see. The gates are re-checked here
-- since DEFINER bypasses RLS.
create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null
     or not public.is_active_user()
     or (public.is_coach() and coalesce(auth.jwt() ->> 'aal', '') <> 'aal2') then
    raise exception 'register_push_token: bu hesap bildirim kaydı ekleyemez.' using errcode = '42501';
  end if;

  insert into public.device_push_tokens (user_id, token, platform)
  values (auth.uid(), p_token, p_platform)
  on conflict (token) do update
     set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

revoke all     on function public.register_push_token(text, text) from public, anon;
grant  execute on function public.register_push_token(text, text) to authenticated;

create or replace function public.dispatch_push()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
-- http_post only queues a row. If that queue is locked, give up on the push quickly.
set lock_timeout = '500ms'
as $$
declare
  v_user   uuid;
  v_kind   text;
  v_url    text;
  v_secret text;
begin
  if tg_table_name = 'messages' then
    -- System messages always come with a notification row; one push is enough.
    if new.kind = 'system' then
      return null;
    end if;
    v_user := new.receiver_id;
    v_kind := 'message';
  else
    v_user := new.client_id;
    v_kind := 'notification';
  end if;

  if not exists (select 1 from public.device_push_tokens t where t.user_id = v_user) then
    return null;
  end if;

  select max(s.decrypted_secret) filter (where s.name = 'push_dispatch_url'),
         max(s.decrypted_secret) filter (where s.name = 'push_dispatch_secret')
    into v_url, v_secret
    from vault.decrypted_secrets s
   where s.name in ('push_dispatch_url', 'push_dispatch_secret');

  if v_url is null or v_secret is null then
    return null;
  end if;

  perform net.http_post(
    url     := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body    := jsonb_build_object('user_id', v_user, 'kind', v_kind)
  );
  return null;
exception
  -- A push problem must never undo the message or notification itself.
  when others then
    raise warning 'dispatch_push: %', sqlerrm;
    return null;
end;
$$;

revoke all on function public.dispatch_push() from public, anon, authenticated;

drop trigger if exists messages_dispatch_push on public.messages;
create trigger messages_dispatch_push
  after insert on public.messages
  for each row execute function public.dispatch_push();

drop trigger if exists notifications_dispatch_push on public.notifications;
create trigger notifications_dispatch_push
  after insert on public.notifications
  for each row execute function public.dispatch_push();

create or replace function public.account_deletion_manifest(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_exists  boolean;
  v_role    public.user_role;
  v_rows    jsonb;
  v_total   bigint;
  v_storage jsonb;
  v_scount  bigint;
begin
  if p_user_id is null then
    raise exception 'account_deletion_manifest: p_user_id zorunludur.' using errcode = '22023';
  end if;

  select exists (select 1 from auth.users u where u.id = p_user_id) into v_exists;
  select p.role into v_role from public.profiles p where p.id = p_user_id;

  select jsonb_build_object(
    'profiles',               (select count(*) from public.profiles      where id        = p_user_id),
    'notifications',          (select count(*) from public.notifications where client_id = p_user_id),
    'messages',               (select count(*) from public.messages
                                where client_id   = p_user_id
                                   or sender_id   = p_user_id
                                   or receiver_id = p_user_id),
    'form_checks',            (select count(*) from public.form_checks       where client_id = p_user_id),
    'daily_logs',             (select count(*) from public.daily_logs        where client_id = p_user_id),
    'workout_logs',           (select count(*) from public.workout_logs      where client_id = p_user_id),
    'nutrition_logs',         (select count(*) from public.nutrition_logs    where client_id = p_user_id),
    'program_approvals',      (select count(*) from public.program_approvals where client_id = p_user_id),
    'workout_plans',          (select count(*) from public.workout_plans     where client_id = p_user_id),
    'workout_plan_exercises', (select count(*) from public.workout_plan_exercises wpe
                                where exists (select 1 from public.workout_plans wp
                                               where wp.id = wpe.plan_id and wp.client_id = p_user_id)),
    'nutrition_plans',        (select count(*) from public.nutrition_plans   where client_id = p_user_id),
    'nutrition_plan_meals',   (select count(*) from public.nutrition_plan_meals npm
                                where exists (select 1 from public.nutrition_plans np
                                               where np.id = npm.plan_id and np.client_id = p_user_id)),
    'progress_entries',       (select count(*) from public.progress_entries  where client_id = p_user_id),
    'progress_photos',        (select count(*) from public.progress_photos   where client_id = p_user_id),
    'coach_actions',          (select count(*) from public.coach_actions     where target_id = p_user_id),
    'activity_sessions',      (select count(*) from public.activity_sessions where user_id  = p_user_id),
    'activity_events',        (select count(*) from public.activity_events   where user_id  = p_user_id),
    'workout_sessions',       (select count(*) from public.workout_sessions  where client_id = p_user_id),
    'mesocycles',             (select count(*) from public.mesocycles m
                                where exists (select 1 from public.workout_plans wp
                                               where wp.id = m.plan_id and wp.client_id = p_user_id)),
    'progression_decisions',  (select count(*) from public.progression_decisions where client_id = p_user_id),
    'device_push_tokens',     (select count(*) from public.device_push_tokens where user_id  = p_user_id)
  ) into v_rows;

  select coalesce(sum(value::bigint), 0) into v_total from jsonb_each_text(v_rows);

  select
    coalesce(jsonb_object_agg(b.bucket_id, b.names), '{}'::jsonb),
    coalesce(sum(jsonb_array_length(b.names)), 0)
  into v_storage, v_scount
  from (
    select o.bucket_id, jsonb_agg(o.name order by o.name) as names
      from storage.objects o
     where o.owner_id = p_user_id::text
        or (o.bucket_id = 'avatars'             and o.name like p_user_id::text || '-%')
        or (o.bucket_id = 'form-checks-media'   and o.name like 'poses/' || p_user_id::text || '-%')
        or (o.bucket_id = 'progress-photos'     and public.progress_photo_owner(o.name) = p_user_id)
        or (o.bucket_id = 'message-attachments' and (
              public.message_attachment_conversation(o.name) = p_user_id
           or public.message_attachment_uploader(o.name)     = p_user_id))
     group by o.bucket_id
  ) b;

  return jsonb_build_object(
    'user_exists',   v_exists,
    'role',          v_role,
    'rows',          v_rows,
    'row_total',     v_total,
    'storage',       v_storage,
    'storage_total', v_scount
  );
end;
$$;

-- DOWN:
--   drop trigger if exists messages_dispatch_push on public.messages;
--   drop trigger if exists notifications_dispatch_push on public.notifications;
--   drop function if exists public.dispatch_push();
--   drop function if exists public.register_push_token(text, text);
--   re-run account_deletion_manifest() from 20260820090000 before dropping the table;
--   drop table if exists public.device_push_tokens;

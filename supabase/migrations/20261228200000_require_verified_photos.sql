-- =============================================================================
-- 20261228200000_require_verified_photos.sql
--
-- B-059, second half: a photo path is accepted only for a file the server has checked. Until now
-- a direct request could skip the check in the app.
--
--   * A trigger on form_checks, profiles and progress_photos asks for a stamp whenever a user
--     writes a new photo path. Clearing a path, or saving a row without changing it, needs none.
--     The stamp must belong to the person writing, so nobody can link a file of someone else.
--   * As in 20261228180000, a checked file is final: no UPDATE policy, and INSERT refuses a name
--     that a row already uses. The app gives every upload a new name.
--
-- Rows written before this migration keep their photos.
--
-- ROLLOUT: apply this only after the web app that calls /api/attachments/verify for these
-- buckets is live. An older app does not ask for a stamp, so its photo uploads are refused.
--
-- Idempotent. DOWN is at the end of the file.
-- =============================================================================

-- Arguments: bucket, then the path columns of the table.
-- SECURITY INVOKER on purpose: is_end_user_write() looks at current_user.
create or replace function public.require_verified_upload()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_path text;
  v_old  jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
begin
  if not public.is_end_user_write() then
    return null;
  end if;

  for i in 1 .. tg_nargs - 1 loop
    v_path := to_jsonb(new) ->> tg_argv[i];
    continue when v_path is null or v_path is not distinct from v_old ->> tg_argv[i];

    if not public.consume_attachment_verification(tg_argv[0], v_path) then
      raise exception '%: fotograf sunucu tarafinda dogrulanmamis. Yeniden yukleyip tekrar deneyin.',
        tg_table_name
        using errcode = '42501';
    end if;
  end loop;

  return null;
end;
$$;

drop trigger if exists form_checks_require_verified_upload on public.form_checks;
create trigger form_checks_require_verified_upload
  after insert or update on public.form_checks
  for each row execute function public.require_verified_upload(
    'form-checks-media', 'front_pose_path', 'back_pose_path');

drop trigger if exists profiles_require_verified_upload on public.profiles;
create trigger profiles_require_verified_upload
  after insert or update on public.profiles
  for each row execute function public.require_verified_upload('avatars', 'avatar_path');

drop trigger if exists progress_photos_require_verified_upload on public.progress_photos;
create trigger progress_photos_require_verified_upload
  after insert or update on public.progress_photos
  for each row execute function public.require_verified_upload('progress-photos', 'photo_path');

-- A checked file is final.
drop policy if exists "avatars_update_own" on storage.objects;
drop policy if exists "form_checks_update_own" on storage.objects;
drop policy if exists "progress_photos_update_own" on storage.objects;

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (name like auth.uid()::text || '-%' or public.is_coach())
    and not exists (select 1 from public.profiles p where p.avatar_path = objects.name)
  );

drop policy if exists "form_checks_insert_own" on storage.objects;
create policy "form_checks_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'form-checks-media'
    and (name like 'poses/' || auth.uid()::text || '-%' or public.is_coach())
    and not exists (
      select 1 from public.form_checks f
       where objects.name in (f.front_pose_path, f.back_pose_path)
    )
  );

drop policy if exists "progress_photos_insert_own" on storage.objects;
create policy "progress_photos_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'progress-photos'
    and public.progress_photo_owner(name) = auth.uid()
    and not exists (select 1 from public.progress_photos p where p.photo_path = objects.name)
  );

do $$
declare
  v_n int;
begin
  if (select prosecdef from pg_proc where oid = 'public.require_verified_upload()'::regprocedure) then
    raise exception 'CHECK FAILED: require_verified_upload must be SECURITY INVOKER';
  end if;

  select count(*) into v_n from pg_trigger
   where tgfoid = 'public.require_verified_upload()'::regprocedure and not tgisinternal;
  if v_n <> 3 then
    raise exception 'CHECK FAILED: expected 3 upload triggers, found %', v_n;
  end if;

  select count(*) into v_n from pg_policies
   where schemaname = 'storage' and tablename = 'objects'
     and permissive = 'PERMISSIVE' and cmd in ('UPDATE', 'ALL');
  if v_n <> 0 then
    raise exception 'CHECK FAILED: % policies still allow replacing a file', v_n;
  end if;
end
$$;

-- DOWN:
--   drop trigger if exists form_checks_require_verified_upload on public.form_checks;
--   drop trigger if exists profiles_require_verified_upload on public.profiles;
--   drop trigger if exists progress_photos_require_verified_upload on public.progress_photos;
--   drop function if exists public.require_verified_upload();
--   Restore the policies "avatars_*", "form_checks_*" (20260816090300) and "progress_photos_*"
--   (20260817220000) for INSERT and UPDATE.

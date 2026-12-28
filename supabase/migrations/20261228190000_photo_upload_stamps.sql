-- =============================================================================
-- 20261228190000_photo_upload_stamps.sql
--
-- B-059, first half: only message attachments had their content checked on the server. The
-- stamps of 20260819110000 can now also be written and used for form check photos, avatars and
-- progress photos. Nothing asks for them yet; 20261228200000 does.
--
-- ROLLOUT: safe with the old and the new web app. The new one needs it, so apply it first.
--
-- Idempotent. DOWN is at the end of the file.
-- =============================================================================

alter table public.message_attachment_verifications
  drop constraint if exists message_attachment_verifications_bucket_chk;
alter table public.message_attachment_verifications
  add constraint message_attachment_verifications_bucket_chk
  check (bucket in ('message-attachments', 'form-checks-media', 'avatars', 'progress-photos'));

-- Owner of an uploaded file. NULL for a name that does not follow the pattern of its bucket.
create or replace function public.upload_object_owner(p_bucket text, p_name text)
returns uuid
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_bucket
    when 'message-attachments' then public.message_attachment_uploader(p_name)
    when 'avatars'             then public.avatar_object_owner(p_name)
    when 'progress-photos'     then public.progress_photo_owner(p_name)
    when 'form-checks-media'   then substring(
      p_name from '^poses/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-[^/]+$'
    )::uuid
  end;
$$;

revoke all on function public.upload_object_owner(text, text) from public, anon, authenticated;

-- Same as in 20260819110000 except for the owner lookup.
create or replace function public.consume_attachment_verification(
  p_bucket text,
  p_path   text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row     public.message_attachment_verifications%rowtype;
  v_current text;
begin
  if p_bucket is null or p_path is null or auth.uid() is null then
    return false;
  end if;

  if public.upload_object_owner(p_bucket, p_path) is distinct from auth.uid() then
    return false;
  end if;

  -- A stamp is used once, whatever the outcome.
  delete from public.message_attachment_verifications
   where bucket = p_bucket
     and path   = p_path
  returning * into v_row;

  if not found or v_row.verified_at < now() - interval '15 minutes' then
    return false;
  end if;

  -- The file must still have the content that was checked.
  select public.attachment_normalize_etag(o.metadata ->> 'eTag')
    into v_current
    from storage.objects o
   where o.bucket_id = p_bucket
     and o.name      = p_path;

  return coalesce(v_current = v_row.object_etag, false);
end;
$$;

-- DOWN (after 20261228200000 was taken back):
--   Run consume_attachment_verification() of 20260819110000 again, then
--   drop function if exists public.upload_object_owner(text, text);
--   delete from public.message_attachment_verifications where bucket <> 'message-attachments';
--   Restore the bucket check of 20260819110000.

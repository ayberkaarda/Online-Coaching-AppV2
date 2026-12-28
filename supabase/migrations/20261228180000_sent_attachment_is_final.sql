-- =============================================================================
-- 20261228180000_sent_attachment_is_final.sql
--
-- The content of an attachment is checked once, when the message is sent. The sender could
-- still replace the file afterwards, so a sent photo could turn into bytes nobody checked.
--
--   * No UPDATE policy on message-attachments: a file is never replaced in place. The app
--     uploads without upsert, so it does not need one.
--   * INSERT refuses a name that a message already uses. Without this, deleting the file and
--     uploading another one under the same name would give the same result.
--
-- The lookup on messages runs with the rights of the uploader. Only the uploader can send a
-- message with this file, so that message is always visible to them.
--
-- Idempotent. DOWN is at the end of the file.
-- =============================================================================

drop policy if exists "message_attachments_update_own" on storage.objects;

drop policy if exists "message_attachments_insert_own" on storage.objects;
create policy "message_attachments_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'message-attachments'
    and public.message_attachment_uploader(name) = auth.uid()
    and (
      public.message_attachment_conversation(name) = auth.uid()
      or public.is_coach()
    )
    and not exists (
      select 1 from public.messages m where m.attachment_path = objects.name
    )
  );

-- DOWN:
--   Run the policies "message_attachments_insert_own" and "message_attachments_update_own" of
--   20260817190200 again.

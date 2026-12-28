-- =============================================================================
-- 20261228160000_storage_access_gates.sql
--
-- The tables with client data are closed to a coach session without the second factor
-- (mfa_aal2_gate) and to a deactivated client (account_active_gate). The files were not:
-- storage.objects only had its permissive per-bucket policies, and is_coach() is also true
-- in an aal1 session. A password alone was enough to read every photo.
--
-- The same two gates now also cover storage.objects, for every bucket and every command.
-- They are RESTRICTIVE, so they only narrow what the bucket policies already allow.
-- Active clients are not affected. Account deletion uses service_role and is not affected.
--
-- Idempotent. DOWN is at the end of the file.
-- =============================================================================

drop policy if exists mfa_aal2_gate on storage.objects;
create policy mfa_aal2_gate
  on storage.objects
  as restrictive
  for all
  to authenticated
  using (
    not (select public.is_coach())
    or (select auth.jwt() ->> 'aal') = 'aal2'
  )
  with check (
    not (select public.is_coach())
    or (select auth.jwt() ->> 'aal') = 'aal2'
  );

drop policy if exists account_active_gate on storage.objects;
create policy account_active_gate
  on storage.objects
  as restrictive
  for all
  to authenticated
  using ((select public.is_active_user()))
  with check ((select public.is_active_user()));

do $$
declare
  v_ok integer;
begin
  select count(*) into v_ok
    from pg_policies p
   where p.schemaname = 'storage'
     and p.tablename  = 'objects'
     and p.policyname in ('mfa_aal2_gate', 'account_active_gate')
     and p.permissive = 'RESTRICTIVE'
     and p.cmd        = 'ALL'
     and p.qual       is not null
     and p.with_check is not null;
  if v_ok <> 2 then
    raise exception 'storage.objects must have both access gates, found %.', v_ok;
  end if;
end
$$;

-- DOWN:
--   drop policy if exists mfa_aal2_gate       on storage.objects;
--   drop policy if exists account_active_gate on storage.objects;

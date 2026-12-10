-- Enforce parental-lock changes inside the database, not only in the UI.
drop policy if exists "No direct access to parental PIN credentials" on private.parental_pin_credentials;
create policy "No direct access to parental PIN credentials"
  on private.parental_pin_credentials for all to authenticated
  using (false) with check (false);

create or replace function private.set_parental_lock_enabled(
  p_enabled boolean,
  p_pin text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if p_enabled is null then return false; end if;
  if not p_enabled and not private.verify_parental_pin(p_pin) then return false; end if;
  update public.app_settings
    set parental_lock_enabled = p_enabled, updated_at = now()
    where user_id = v_user_id;
  return found;
end;
$$;

revoke all on function private.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function private.set_parental_lock_enabled(boolean, text) to authenticated;

create or replace function public.set_parental_lock_enabled(
  p_enabled boolean,
  p_pin text default null
)
returns boolean
language sql
set search_path = ''
as $$ select private.set_parental_lock_enabled(p_enabled, p_pin); $$;

revoke all on function public.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function public.set_parental_lock_enabled(boolean, text) to authenticated;

revoke insert (parental_lock_enabled) on table public.app_settings from authenticated;
revoke update (parental_lock_enabled) on table public.app_settings from authenticated;


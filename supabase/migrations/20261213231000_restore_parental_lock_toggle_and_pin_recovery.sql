-- Restore the user-controlled +18 lock toggle while keeping authenticated/MFA checks.
alter table public.app_settings
  drop constraint if exists app_settings_parental_lock_mandatory;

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
  if p_enabled is null or not private.mfa_assurance_ok() then return false; end if;

  insert into public.app_settings (user_id, parental_lock_enabled, updated_at)
  values (v_user_id, p_enabled, now())
  on conflict (user_id) do update
    set parental_lock_enabled = excluded.parental_lock_enabled,
        updated_at = excluded.updated_at;
  return true;
end;
$$;

create or replace function public.set_parental_lock_enabled(
  p_enabled boolean,
  p_pin text default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if p_enabled is null or not private.mfa_assurance_ok() then return false; end if;
  return private.set_parental_lock_enabled(p_enabled, p_pin);
end;
$$;

create or replace function private.reset_parental_pin_after_recovery(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not private.mfa_assurance_ok() then return false; end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then return false; end if;

  insert into private.parental_pin_credentials
    (user_id, pin_hash, failed_attempts, locked_until, updated_at)
  values (
    v_user_id,
    extensions.crypt(p_pin, extensions.gen_salt('bf', 12)),
    0, null, now()
  )
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash,
        failed_attempts = 0,
        locked_until = null,
        updated_at = excluded.updated_at;
  return true;
end;
$$;

create or replace function public.reset_parental_pin_after_recovery(p_pin text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not private.mfa_assurance_ok() then return false; end if;
  return private.reset_parental_pin_after_recovery(p_pin);
end;
$$;

revoke all on function private.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function private.set_parental_lock_enabled(boolean, text) to authenticated;
revoke all on function public.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function public.set_parental_lock_enabled(boolean, text) to authenticated;
revoke all on function private.reset_parental_pin_after_recovery(text) from public, anon;
grant execute on function private.reset_parental_pin_after_recovery(text) to authenticated;
revoke all on function public.reset_parental_pin_after_recovery(text) from public, anon;
grant execute on function public.reset_parental_pin_after_recovery(text) to authenticated;

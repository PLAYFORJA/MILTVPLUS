-- Make the +18 parental lock mandatory at the database layer.
-- Existing users keep their PIN hash; this only prevents disabling the lock.
update public.app_settings
set parental_lock_enabled = true
where parental_lock_enabled is distinct from true;

alter table public.app_settings
  drop constraint if exists app_settings_parental_lock_mandatory;

alter table public.app_settings
  add constraint app_settings_parental_lock_mandatory
  check (parental_lock_enabled is true);

-- Keep the historical RPC signature for older clients, but reject attempts to
-- turn the protection off. Enforce MFA inside the privileged function as well.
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
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_enabled is distinct from true then
    return false;
  end if;
  if not private.mfa_assurance_ok() then
    return false;
  end if;

  update public.app_settings
    set parental_lock_enabled = true,
        updated_at = now()
    where user_id = v_user_id;
  return found;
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
  if p_enabled is distinct from true or not private.mfa_assurance_ok() then
    return false;
  end if;
  return private.set_parental_lock_enabled(p_enabled, p_pin);
end;
$$;

revoke all on function private.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function private.set_parental_lock_enabled(boolean, text) to authenticated;
revoke all on function public.set_parental_lock_enabled(boolean, text) from public, anon;
grant execute on function public.set_parental_lock_enabled(boolean, text) to authenticated;

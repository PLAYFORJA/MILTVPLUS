-- Provide the server-side PIN recovery RPC expected by the current client.
-- The reset is allowed only for an authenticated session that satisfies the
-- account's MFA assurance policy. PIN hashes remain in the private schema.
create or replace function private.reset_parental_pin(p_pin text)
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
  if not private.mfa_assurance_ok() then
    return false;
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return false;
  end if;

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

-- Compatibility name used by the account-recovery work in PR #52.
create or replace function private.reset_parental_pin_after_recovery(p_pin text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select private.reset_parental_pin(p_pin);
$$;

create or replace function public.reset_parental_pin(p_pin text)
returns boolean
language sql
set search_path = ''
as $$
  select private.reset_parental_pin(p_pin);
$$;

create or replace function public.reset_parental_pin_after_recovery(p_pin text)
returns boolean
language sql
set search_path = ''
as $$
  select private.reset_parental_pin_after_recovery(p_pin);
$$;

revoke all on function private.reset_parental_pin(text) from public, anon;
revoke all on function private.reset_parental_pin_after_recovery(text) from public, anon;
grant execute on function private.reset_parental_pin(text) to authenticated;
grant execute on function private.reset_parental_pin_after_recovery(text) to authenticated;

revoke all on function public.reset_parental_pin(text) from public, anon;
revoke all on function public.reset_parental_pin_after_recovery(text) from public, anon;
grant execute on function public.reset_parental_pin(text) to authenticated;
grant execute on function public.reset_parental_pin_after_recovery(text) to authenticated;

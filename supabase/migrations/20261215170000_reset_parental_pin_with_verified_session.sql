-- Allow a signed-in user to replace a forgotten +18 PIN without knowing the old PIN.
-- The public invoker RPC enforces the same MFA assurance policy as the existing PIN operations.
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
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'PIN must contain exactly four digits';
  end if;
  if not private.mfa_assurance_ok() then
    return false;
  end if;

  update private.parental_pin_credentials
    set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 12)),
        failed_attempts = 0,
        locked_until = null,
        updated_at = now()
    where user_id = v_user_id;

  if not found then
    insert into private.parental_pin_credentials
      (user_id, pin_hash, failed_attempts, locked_until, updated_at)
    values (
      v_user_id,
      extensions.crypt(p_pin, extensions.gen_salt('bf', 12)),
      0, null, now()
    );
  end if;
  return true;
end;
$$;

create or replace function public.reset_parental_pin(p_pin text)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.mfa_assurance_ok() then
    return false;
  end if;
  return private.reset_parental_pin(p_pin);
end;
$$;

revoke all on function private.reset_parental_pin(text) from public, anon;
grant execute on function private.reset_parental_pin(text) to authenticated;
revoke all on function public.reset_parental_pin(text) from public, anon;
grant execute on function public.reset_parental_pin(text) to authenticated;

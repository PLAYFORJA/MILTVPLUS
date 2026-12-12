-- Enforce the same AAL2 policy on security-definer parental PIN RPCs.
-- RLS cannot protect these operations because their private implementations
-- intentionally run with elevated privileges. The public invoker wrappers must
-- reject an AAL1 session whenever the account has a verified TOTP factor.

create or replace function public.set_parental_pin(
  p_pin text,
  p_current_pin text default null
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if not private.mfa_assurance_ok() then
    return false;
  end if;
  return private.set_parental_pin(p_pin, p_current_pin);
end;
$$;

create or replace function public.has_parental_pin()
returns boolean
language sql
set search_path = ''
as $$
  select private.mfa_assurance_ok() and private.has_parental_pin();
$$;

create or replace function public.verify_parental_pin(p_pin text)
returns boolean
language sql
set search_path = ''
as $$
  select private.mfa_assurance_ok() and private.verify_parental_pin(p_pin);
$$;

create or replace function public.set_parental_lock_enabled(
  p_enabled boolean,
  p_pin text default null
)
returns boolean
language sql
set search_path = ''
as $$
  select private.mfa_assurance_ok() and private.set_parental_lock_enabled(p_enabled, p_pin);
$$;

revoke all on function public.set_parental_pin(text, text) from public, anon;
revoke all on function public.has_parental_pin() from public, anon;
revoke all on function public.verify_parental_pin(text) from public, anon;
revoke all on function public.set_parental_lock_enabled(boolean, text) from public, anon;

grant execute on function public.set_parental_pin(text, text) to authenticated;
grant execute on function public.has_parental_pin() to authenticated;
grant execute on function public.verify_parental_pin(text) to authenticated;
grant execute on function public.set_parental_lock_enabled(boolean, text) to authenticated;

-- The former UI flag was only a preference, not real MFA enforcement.
-- Default to off until enrollment, challenge, login and AAL2 enforcement are implemented.
alter table public.app_settings
  alter column two_factor_enabled set default false;
update public.app_settings
  set two_factor_enabled = false
  where two_factor_enabled is distinct from false;

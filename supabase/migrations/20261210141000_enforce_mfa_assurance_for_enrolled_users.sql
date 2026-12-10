create or replace function private.mfa_assurance_ok()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    not exists (
      select 1
      from auth.mfa_factors
      where user_id = auth.uid()
        and status::text = 'verified'
    )
    or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

revoke all on function private.mfa_assurance_ok() from public, anon;
grant execute on function private.mfa_assurance_ok() to authenticated;

drop policy if exists "Users read own record" on public.users;
create policy "Users read own record"
on public.users for select to authenticated
using ((select auth.uid()) = id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own profile" on public.profiles;
create policy "Users manage own profile"
on public.profiles for all to authenticated
using ((select auth.uid()) = id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
on public.favorites for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own app_settings" on public.app_settings;
create policy "Users manage own app_settings"
on public.app_settings for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own history" on public.watch_history;
create policy "Users manage own history"
on public.watch_history for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own custom channels" on public.custom_channels;
create policy "Users manage own custom channels"
on public.custom_channels for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own notification preferences" on public.notification_preferences;
create policy "Users manage own notification preferences"
on public.notification_preferences for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own registered devices" on public.user_devices;
create policy "Users manage own registered devices"
on public.user_devices for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions"
on public.push_subscriptions for all to authenticated
using ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()))
with check ((select auth.uid()) = user_id and (select private.mfa_assurance_ok()));

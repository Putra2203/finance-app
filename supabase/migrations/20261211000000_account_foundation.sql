create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 60),
  state text not null default 'active' check (state in ('active', 'disabled', 'deleting')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index profiles_single_owner on public.profiles ((true));

create table public.financial_settings (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  locale text not null default 'id-ID' check (locale in ('id-ID', 'en-US')),
  timezone text not null default 'Asia/Jakarta',
  currency text not null default 'IDR' check (currency = 'IDR'),
  theme text not null default 'system' check (theme in ('system', 'light', 'dark')),
  payday smallint check (payday between 1 and 31),
  salary_idr bigint not null default 6500000 check (salary_idr > 0),
  maximum_bonus_idr bigint not null default 2200000 check (maximum_bonus_idr >= 0),
  bonus_frequency smallint not null default 3 check (bonus_frequency between 0 and 12),
  living_budget_idr bigint not null default 2300000 check (living_budget_idr > 0),
  transport_budget_idr bigint not null default 100000 check (transport_budget_idr >= 0 and transport_budget_idr <= living_budget_idr),
  opening_money_idr bigint not null default 6000000 check (opening_money_idr >= 0),
  proposed_savings_idr bigint not null default 4000000 check (proposed_savings_idr >= 0),
  emergency_target_idr bigint not null default 15000000 check (emergency_target_idr > 0),
  wealth_target_idr bigint not null default 100000000 check (wealth_target_idr > 0),
  onboarding_step smallint not null default 0 check (onboarding_step between 0 and 5),
  onboarding_completed_at timestamptz check (onboarding_completed_at is null or onboarding_step = 5),
  updated_at timestamptz not null default now(),
  constraint maximum_income_fits_bigint check (salary_idr::numeric + maximum_bonus_idr <= 9223372036854775807)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  action text not null check (char_length(action) between 1 and 80),
  created_at timestamptz not null default now()
);

create index audit_logs_owner_date_idx on public.audit_logs (user_id, created_at desc);

create function private.seed_financial_settings()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.financial_settings (user_id) values (new.user_id);
  return new;
end;
$$;

create trigger seed_financial_settings
after insert on public.profiles for each row execute function private.seed_financial_settings();

-- The profile state is independent of the access token's validity window.
create function private.is_active_owner()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where user_id = (select auth.uid()) and state = 'active'
  );
$$;

grant usage on schema private to authenticated;
grant execute on function private.is_active_owner() to authenticated;

alter table public.profiles enable row level security;
alter table public.financial_settings enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_read_self on public.profiles for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_active_owner()));

create policy settings_read_self on public.financial_settings for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_active_owner()));

create policy audit_read_self on public.audit_logs for select to authenticated
using (user_id = (select auth.uid()) and (select private.is_active_owner()));

revoke all on public.profiles, public.financial_settings, public.audit_logs from public, anon, authenticated, service_role;
grant select on public.profiles to authenticated;
grant select (user_id, currency, locale, timezone, theme, payday, onboarding_step, onboarding_completed_at, updated_at)
  on public.financial_settings to authenticated;

-- Serialize exact currency values before PostgREST's JSON reaches JavaScript.
create function public.get_my_account()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile', jsonb_build_object('id', p.user_id, 'displayName', p.display_name, 'createdAt', p.created_at),
    'settings', jsonb_build_object(
      'currency', s.currency, 'locale', s.locale, 'timezone', s.timezone, 'theme', s.theme, 'payday', s.payday,
      'salaryIdr', s.salary_idr::text, 'maximumBonusIdr', s.maximum_bonus_idr::text,
      'maximumMonthlyIncomeIdr', (s.salary_idr::numeric + s.maximum_bonus_idr)::text,
      'bonusFrequency', s.bonus_frequency, 'livingBudgetIdr', s.living_budget_idr::text,
      'transportBudgetIdr', s.transport_budget_idr::text, 'openingMoneyIdr', s.opening_money_idr::text,
      'proposedSavingsIdr', s.proposed_savings_idr::text, 'emergencyTargetIdr', s.emergency_target_idr::text,
      'wealthTargetIdr', s.wealth_target_idr::text
    ),
    'onboarding', jsonb_build_object('step', s.onboarding_step, 'completedAt', s.onboarding_completed_at)
  )
  from public.profiles p join public.financial_settings s using (user_id)
  where p.user_id = (select auth.uid()) and p.state = 'active';
$$;

create function private.lock_active_owner()
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid;
begin
  select user_id into actor from public.profiles
  where user_id = (select auth.uid()) and state = 'active'
  for update;
  if actor is null then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
  return actor;
end;
$$;

-- Accept only whitelisted fields and canonical text amounts even on direct RPC calls.
create function private.apply_settings(actor uuid, changes jsonb)
returns void language plpgsql set search_path = '' as $$
declare field text; value jsonb;
begin
  if jsonb_typeof(changes) is distinct from 'object' then
    raise exception 'Expected settings object' using errcode = '22023';
  end if;
  for field, value in select * from jsonb_each(changes) loop
    case field
      when 'displayName', 'locale', 'timezone', 'theme' then
        if jsonb_typeof(value) <> 'string' then
          raise exception 'Expected text' using errcode = '22023';
        end if;
      when 'payday', 'bonusFrequency' then
        if not (field = 'payday' and value = 'null'::jsonb)
           and (jsonb_typeof(value) <> 'number' or (value #>> '{}') !~ '^[0-9]{1,2}$') then
          raise exception 'Expected whole number' using errcode = '22023';
        end if;
      when 'salaryIdr', 'maximumBonusIdr', 'livingBudgetIdr', 'transportBudgetIdr',
           'openingMoneyIdr', 'proposedSavingsIdr', 'emergencyTargetIdr', 'wealthTargetIdr' then
        if jsonb_typeof(value) <> 'string' or (value #>> '{}') !~ '^(0|[1-9][0-9]{0,18})$' then
          raise exception 'Expected canonical IDR text' using errcode = '22023';
        end if;
      else
        raise exception 'Unknown settings field' using errcode = '22023';
    end case;
  end loop;

  if changes ? 'timezone' and not exists (
    select 1 from pg_catalog.pg_timezone_names where name = changes->>'timezone'
  ) then
    raise exception 'Unknown timezone' using errcode = '22023';
  end if;

  if changes ? 'displayName' then
    update public.profiles set display_name = btrim(changes->>'displayName'), updated_at = now()
    where user_id = actor;
  end if;

  update public.financial_settings set
    locale = coalesce(changes->>'locale', locale),
    timezone = coalesce(changes->>'timezone', timezone),
    theme = coalesce(changes->>'theme', theme),
    payday = case when changes ? 'payday' then (changes->>'payday')::smallint else payday end,
    salary_idr = coalesce((changes->>'salaryIdr')::bigint, salary_idr),
    maximum_bonus_idr = coalesce((changes->>'maximumBonusIdr')::bigint, maximum_bonus_idr),
    bonus_frequency = coalesce((changes->>'bonusFrequency')::smallint, bonus_frequency),
    living_budget_idr = coalesce((changes->>'livingBudgetIdr')::bigint, living_budget_idr),
    transport_budget_idr = coalesce((changes->>'transportBudgetIdr')::bigint, transport_budget_idr),
    opening_money_idr = coalesce((changes->>'openingMoneyIdr')::bigint, opening_money_idr),
    proposed_savings_idr = coalesce((changes->>'proposedSavingsIdr')::bigint, proposed_savings_idr),
    emergency_target_idr = coalesce((changes->>'emergencyTargetIdr')::bigint, emergency_target_idr),
    wealth_target_idr = coalesce((changes->>'wealthTargetIdr')::bigint, wealth_target_idr),
    updated_at = now()
  where user_id = actor;
end;
$$;

create function public.save_my_settings(changes jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.lock_active_owner();
begin
  perform private.apply_settings(actor, changes);
  insert into public.audit_logs (user_id, action) values (actor, 'settings.updated');
  return public.get_my_account();
end;
$$;

create function public.save_my_onboarding(changes jsonb, next_step integer, complete boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.lock_active_owner(); current_step integer; completed_at timestamptz;
begin
  select onboarding_step, onboarding_completed_at into current_step, completed_at
  from public.financial_settings where user_id = actor;

  if completed_at is not null then
    if complete is true and next_step = 5 and changes = '{}'::jsonb then
      return public.get_my_account();
    end if;
    raise exception 'Onboarding already completed' using errcode = '23514';
  end if;

  if next_step is null or next_step < 0 or next_step > least(current_step + 1, 5)
     or (complete is true and (current_step <> 5 or next_step <> 5)) then
    raise exception 'Invalid onboarding progression' using errcode = '23514';
  end if;

  perform private.apply_settings(actor, changes);

  update public.financial_settings set
    onboarding_step = greatest(current_step, next_step),
    onboarding_completed_at = case when complete is true then now() end
  where user_id = actor;

  insert into public.audit_logs (user_id, action)
    values (actor, case when complete is true then 'onboarding.completed' else 'onboarding.saved' end);
  return public.get_my_account();
end;
$$;

create function public.record_my_auth_event(event text)
returns void language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.lock_active_owner();
begin
  if event is null or event not in ('auth.login', 'auth.logout') then
    raise exception 'Invalid auth event' using errcode = '22023';
  end if;
  insert into public.audit_logs (user_id, action) values (actor, event);
end;
$$;

revoke all on function public.get_my_account(), public.save_my_settings(jsonb),
  public.save_my_onboarding(jsonb, integer, boolean), public.record_my_auth_event(text)
  from public, anon, authenticated, service_role;
grant execute on function public.get_my_account(), public.save_my_settings(jsonb),
  public.save_my_onboarding(jsonb, integer, boolean), public.record_my_auth_event(text)
  to authenticated;

-- Budget periods use the payday recorded by their effective-dated policy.
create function private.revise_budget_payday()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  prior public.budgets;
  revision_id uuid;
  effective_day date := (statement_timestamp() at time zone new.timezone)::date;
begin
  select * into prior from public.budgets
    where user_id = new.user_id and effective_on <= effective_day
    order by effective_on desc limit 1;
  if not found or prior.cycle <> 'payday' or prior.payday = new.payday then return new; end if;

  insert into public.budgets (user_id, effective_on, cycle_since, cycle, payday, limit_idr,
    rollover, monthly_threshold, category_threshold, daily_threshold, minimum_cash_idr)
  values (new.user_id, effective_day, effective_day, 'payday', new.payday, prior.limit_idr,
    prior.rollover, prior.monthly_threshold, prior.category_threshold, prior.daily_threshold, prior.minimum_cash_idr)
  on conflict (user_id, effective_on) do update set payday = excluded.payday, cycle_since = excluded.cycle_since
  returning id into revision_id;

  if revision_id <> prior.id then
    insert into public.budget_categories (user_id, budget_id, category_id, limit_idr)
      select new.user_id, revision_id, category_id, limit_idr from public.budget_categories
      where user_id = new.user_id and budget_id = prior.id;
  end if;
  return new;
end;
$$;

revoke all on function private.revise_budget_payday() from public, anon, authenticated, service_role;

create trigger revise_budget_payday after update of payday on public.financial_settings
for each row when (new.payday is not null) execute function private.revise_budget_payday();

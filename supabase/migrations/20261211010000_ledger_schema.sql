create type public.wallet_type as enum ('BANK', 'E_WALLET', 'CASH', 'SAVINGS', 'INVESTMENT', 'LIABILITY');
create type public.ledger_account_kind as enum ('ASSET', 'LIABILITY', 'INCOME', 'EXPENSE', 'EQUITY');
create type public.ledger_transaction_type as enum ('INCOME', 'EXPENSE', 'TRANSFER', 'REFUND', 'FEE', 'ADJUSTMENT');

alter table public.financial_settings add column wallet_opening_confirmed_at timestamptz;

create table public.ledger_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  kind public.ledger_account_kind not null,
  system_role public.ledger_account_kind,
  unique (user_id, id),
  unique (user_id, system_role),
  check (system_role is null or (kind = system_role and kind in ('INCOME', 'EXPENSE', 'EQUITY')))
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  account_id uuid not null unique,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  type public.wallet_type not null,
  protected boolean not null default false check (not protected or type in ('BANK', 'E_WALLET', 'CASH', 'SAVINGS')),
  opened_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, account_id) references public.ledger_accounts (user_id, id) on delete cascade
);
create unique index wallet_active_name on public.wallets (user_id, lower(name)) where archived_at is null;

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  kind public.ledger_account_kind not null check (kind in ('INCOME', 'EXPENSE')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create unique index category_active_name on public.categories (user_id, kind, lower(name)) where archived_at is null;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  group_id uuid not null,
  type public.ledger_transaction_type not null,
  purpose text not null default 'ORDINARY' check (purpose in ('ORDINARY', 'OPENING', 'RECONCILIATION')),
  wallet_id uuid not null,
  to_wallet_id uuid,
  category_id uuid,
  amount_idr bigint not null check (
    amount_idr between -9223372036854775807 and 9223372036854775807
    and amount_idr <> 0 and (amount_idr > 0 or type = 'ADJUSTMENT')
  ),
  effective_at timestamptz not null check (isfinite(effective_at)),
  recorded_at timestamptz not null default clock_timestamp(),
  description text not null default '' check (char_length(description) <= 100),
  note text not null default '' check (char_length(note) <= 500),
  origin text not null default 'MANUAL' check (origin = 'MANUAL'),
  reverses_id uuid,
  replaces_id uuid,
  fee_for_id uuid,
  unique (user_id, id),
  unique (user_id, reverses_id),
  unique (user_id, replaces_id),
  check ((type = 'TRANSFER') = (to_wallet_id is not null)),
  check (wallet_id <> to_wallet_id),
  check (type not in ('TRANSFER', 'ADJUSTMENT') or category_id is null),
  check (purpose = 'ORDINARY' or type = 'ADJUSTMENT'),
  check (fee_for_id is null or type = 'FEE'),
  check (reverses_id is null or replaces_id is null),
  foreign key (user_id, wallet_id) references public.wallets (user_id, id) on delete cascade,
  foreign key (user_id, to_wallet_id) references public.wallets (user_id, id) on delete cascade,
  foreign key (user_id, category_id) references public.categories (user_id, id) on delete no action deferrable initially deferred,
  foreign key (user_id, group_id) references public.transactions (user_id, id) on delete no action deferrable initially deferred,
  foreign key (user_id, reverses_id) references public.transactions (user_id, id) on delete no action deferrable initially deferred,
  foreign key (user_id, replaces_id) references public.transactions (user_id, id) on delete no action deferrable initially deferred,
  foreign key (user_id, fee_for_id) references public.transactions (user_id, id) on delete no action deferrable initially deferred
);
create index ledger_transactions_feed on public.transactions (user_id, effective_at desc, id desc);
create index ledger_transactions_wallet on public.transactions (user_id, wallet_id, effective_at desc);
create index ledger_transactions_destination on public.transactions (user_id, to_wallet_id, effective_at desc) where to_wallet_id is not null;
create index ledger_transactions_category on public.transactions (user_id, category_id) where category_id is not null;
create index ledger_transactions_group on public.transactions (user_id, group_id);

create table public.ledger_entries (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  transaction_id uuid not null,
  account_id uuid not null,
  amount_idr bigint not null check (amount_idr <> 0 and amount_idr >= -9223372036854775807),
  primary key (user_id, transaction_id, account_id),
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade,
  foreign key (user_id, account_id) references public.ledger_accounts (user_id, id) on delete cascade
);
create index ledger_entries_account on public.ledger_entries (user_id, account_id, transaction_id);

create table public.transaction_sources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  transaction_id uuid not null,
  kind text not null check (kind = 'MANUAL'),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, transaction_id, kind),
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade
);

create table public.wallet_reconciliations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  wallet_id uuid not null,
  observed_at timestamptz not null check (isfinite(observed_at)),
  observed_idr bigint not null check (observed_idr >= -9223372036854775807),
  expected_idr numeric not null check (scale(expected_idr) = 0),
  adjustment_id uuid,
  recorded_at timestamptz not null default clock_timestamp(),
  unique (user_id, id),
  unique (user_id, adjustment_id),
  foreign key (user_id, wallet_id) references public.wallets (user_id, id) on delete cascade,
  foreign key (user_id, adjustment_id) references public.transactions (user_id, id) on delete no action deferrable initially deferred
);
create index wallet_reconciliations_order on public.wallet_reconciliations (user_id, wallet_id, observed_at desc);

create table public.command_keys (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  operation text not null,
  key text not null,
  request_hash bytea not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, operation, key)
);

do $$
declare tbl text;
begin
  foreach tbl in array array['ledger_accounts','wallets','categories','transactions','ledger_entries','transaction_sources','wallet_reconciliations','command_keys']
  loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', tbl);
    execute format('create policy owner_read on public.%I for select to authenticated using (user_id = (select auth.uid()) and (select private.is_active_owner()))', tbl);
  end loop;
end;
$$;

-- This helper defines the two exact postings for both commands and commit-time validation.
create function private.ledger_template(t public.transactions)
returns table(account_id uuid, amount_idr bigint)
language plpgsql stable set search_path = '' as $$
declare
  source_kind public.ledger_account_kind;
  dest_kind public.ledger_account_kind;
  source_type public.wallet_type;
  opened timestamptz;
  dest_opened timestamptz;
  source_account uuid;
  counterpart uuid;
  category_kind public.ledger_account_kind;
  system_kind public.ledger_account_kind;
  source_amount bigint;
  original public.transactions%rowtype;
begin
  if t.reverses_id is not null then
    select * into strict original from public.transactions where user_id = t.user_id and id = t.reverses_id;
    if original.reverses_id is not null or original.purpose = 'OPENING'
      or (t.type, t.purpose, t.wallet_id, t.to_wallet_id, t.category_id, t.amount_idr, t.effective_at, t.group_id, t.fee_for_id)
      is distinct from (original.type, original.purpose, original.wallet_id, original.to_wallet_id, original.category_id,
        original.amount_idr, original.effective_at, original.group_id, original.fee_for_id) then
      raise exception 'invalid_reversal' using errcode = '23514';
    end if;
    return query select e.account_id, -e.amount_idr from public.ledger_entries e
      where e.user_id = t.user_id and e.transaction_id = t.reverses_id;
    return;
  end if;

  if t.fee_for_id is not null and not exists (
    select 1 from public.transactions parent where parent.user_id = t.user_id and parent.id = t.fee_for_id
      and parent.type = 'TRANSFER' and parent.reverses_id is null and parent.group_id = t.group_id
      and parent.wallet_id = t.wallet_id and parent.effective_at = t.effective_at
  ) then raise exception 'invalid_fee_link' using errcode = '23514'; end if;
  if t.replaces_id is not null and not exists (
    select 1 from public.transactions prior join public.transactions undo
      on undo.user_id = prior.user_id and undo.reverses_id = prior.id
    where prior.user_id = t.user_id and prior.id = t.replaces_id and prior.group_id = t.group_id
  ) then raise exception 'invalid_replacement' using errcode = '23514'; end if;

  select w.account_id, a.kind, w.type, w.opened_at into strict source_account, source_kind, source_type, opened
    from public.wallets w join public.ledger_accounts a on a.user_id = w.user_id and a.id = w.account_id
    where w.user_id = t.user_id and w.id = t.wallet_id;

  if (source_type = 'LIABILITY' and source_kind <> 'LIABILITY') or
     (source_type <> 'LIABILITY' and source_kind <> 'ASSET') or
     (t.purpose = 'OPENING' and opened is distinct from t.effective_at) or
     (t.purpose <> 'OPENING' and t.effective_at <= opened) then
    raise exception 'invalid_wallet_posting' using errcode = '23514';
  end if;

  if t.type = 'TRANSFER' then
    select w.account_id, a.kind, w.opened_at into strict counterpart, dest_kind, dest_opened
      from public.wallets w join public.ledger_accounts a on a.user_id = w.user_id and a.id = w.account_id
      where w.user_id = t.user_id and w.id = t.to_wallet_id;
    if source_kind <> 'ASSET' or dest_kind <> 'ASSET' or source_account = counterpart or t.effective_at <= dest_opened then
      raise exception 'invalid_transfer' using errcode = '23514';
    end if;
    source_amount := -t.amount_idr;
  else
    system_kind := case when t.type = 'INCOME' then 'INCOME' when t.type = 'ADJUSTMENT' then 'EQUITY' else 'EXPENSE' end;
    if t.category_id is not null then
      select kind into strict category_kind from public.categories where user_id = t.user_id and id = t.category_id;
      if category_kind <> system_kind then raise exception 'invalid_category' using errcode = '23514'; end if;
    end if;
    if t.type = 'INCOME' and source_kind <> 'ASSET' then
      raise exception 'invalid_income_wallet' using errcode = '23514';
    end if;
    select id into strict counterpart from public.ledger_accounts where user_id = t.user_id and system_role = system_kind;
    source_amount := case
      when t.type = 'ADJUSTMENT' and source_kind = 'LIABILITY' then -t.amount_idr
      when t.type in ('EXPENSE', 'FEE') then -t.amount_idr
      else t.amount_idr
    end;
  end if;
  return query select source_account, source_amount union all select counterpart, -source_amount;
end;
$$;

create function private.check_ledger_transaction(owner_id uuid, posting_id uuid)
returns void language plpgsql set search_path = '' as $$
declare t public.transactions%rowtype;
begin
  select * into t from public.transactions where user_id = owner_id and id = posting_id;
  if not found then return; end if;

  if (select count(*) <> 2 or coalesce(sum(e.amount_idr), 0) <> 0 from public.ledger_entries e
      where e.user_id = owner_id and e.transaction_id = posting_id)
     or exists (
       (select e.account_id, e.amount_idr from public.ledger_entries e where e.user_id = owner_id and e.transaction_id = posting_id)
       except (select p.account_id, p.amount_idr from private.ledger_template(t) p)
     ) then
    raise exception 'invalid_postings' using errcode = '23514';
  end if;
end;
$$;

create function private.enforce_ledger_transaction()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'transactions' then
    if tg_op <> 'INSERT' then perform private.check_ledger_transaction(old.user_id, old.id); end if;
    if tg_op <> 'DELETE' then perform private.check_ledger_transaction(new.user_id, new.id); end if;
  else
    if tg_op <> 'INSERT' then perform private.check_ledger_transaction(old.user_id, old.transaction_id); end if;
    if tg_op <> 'DELETE' then perform private.check_ledger_transaction(new.user_id, new.transaction_id); end if;
  end if;
  return null;
end;
$$;

create constraint trigger transactions_require_exact_postings
after insert or update on public.transactions deferrable initially deferred
for each row execute function private.enforce_ledger_transaction();

create constraint trigger entries_require_exact_postings
after insert or update or delete on public.ledger_entries deferrable initially deferred
for each row execute function private.enforce_ledger_transaction();

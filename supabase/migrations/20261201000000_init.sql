-- Humanizer schema: users, credit_balances, transactions, rewrites.
--
-- Every credit change goes through a SECURITY DEFINER function below, and only the
-- service role (the Next.js server) may call them. Browsers can read their own rows
-- through RLS but can never write balances, transactions or rewrites directly.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  save_history boolean not null default false, -- opt-in to storing full text
  created_at timestamptz not null default now()
);

create table public.credit_balances (
  user_id uuid primary key references public.users (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.rewrites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  input_word_count integer not null check (input_word_count > 0),
  output_word_count integer,
  credits_charged integer not null check (credits_charged > 0),
  tone text not null,
  audience text not null,
  format text not null,
  length text not null,
  model text,
  input_tokens integer,
  output_tokens integer,
  error text,
  -- Full text is stored only when users.save_history is true at the time of the rewrite.
  input_text text,
  output_text text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index rewrites_user_created_idx on public.rewrites (user_id, created_at desc);
create index rewrites_pending_idx on public.rewrites (created_at) where status = 'pending';

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  amount integer not null, -- positive adds credits, negative spends them
  kind text not null check (kind in ('signup_bonus', 'purchase', 'rewrite', 'refund')),
  rewrite_id uuid references public.rewrites (id) on delete set null,
  stripe_session_id text unique, -- makes webhook retries idempotent
  amount_paid_cents integer,
  currency text,
  created_at timestamptz not null default now()
);

create index transactions_user_created_idx on public.transactions (user_id, created_at desc);
-- At most one refund per rewrite, even under concurrent calls.
create unique index transactions_one_refund_per_rewrite
  on public.transactions (rewrite_id) where kind = 'refund';

-- ---------------------------------------------------------------------------
-- Row level security: users may read their own rows; writes go through functions.
-- ---------------------------------------------------------------------------

alter table public.users enable row level security;
alter table public.credit_balances enable row level security;
alter table public.transactions enable row level security;
alter table public.rewrites enable row level security;

create policy "read own profile" on public.users
  for select to authenticated using (id = (select auth.uid()));
create policy "update own profile" on public.users
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "read own balance" on public.credit_balances
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own transactions" on public.transactions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "read own rewrites" on public.rewrites
  for select to authenticated using (user_id = (select auth.uid()));

-- Users may only change their history preference, nothing else on their profile.
revoke update on public.users from authenticated, anon;
grant update (save_history) on public.users to authenticated;

revoke insert, update, delete on public.credit_balances, public.transactions, public.rewrites
  from authenticated, anon;

-- ---------------------------------------------------------------------------
-- New user: profile row, 5 free credits, and a ledger entry, all in one transaction.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email) values (new.id, coalesce(new.email, ''));
  insert into public.credit_balances (user_id, balance) values (new.id, 5);
  insert into public.transactions (user_id, amount, kind) values (new.id, 5, 'signup_bonus');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- reserve_rewrite: rate-limit check + credit check + deduction + usage row,
-- in a single transaction, before the Claude call is made.
-- ---------------------------------------------------------------------------

create or replace function public.reserve_rewrite(
  p_user_id uuid,
  p_cost integer,
  p_word_count integer,
  p_tone text,
  p_audience text,
  p_format text,
  p_length text,
  p_per_minute integer,
  p_per_hour integer
)
returns table (rewrite_id uuid, new_balance integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_balance integer;
  v_rewrite_id uuid;
begin
  if p_cost <= 0 then
    raise exception 'INVALID_COST' using errcode = 'P0001';
  end if;

  -- Lock the balance row first. This serialises concurrent requests from the
  -- same user, so the rate-limit counts and the balance check below are exact.
  select cb.balance into v_balance
  from public.credit_balances cb
  where cb.user_id = p_user_id
  for update;

  if not found then
    raise exception 'NO_ACCOUNT' using errcode = 'P0001';
  end if;

  if (select count(*) from public.rewrites r
      where r.user_id = p_user_id and r.created_at > now() - interval '1 minute') >= p_per_minute
     or (select count(*) from public.rewrites r
      where r.user_id = p_user_id and r.created_at > now() - interval '1 hour') >= p_per_hour then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  if v_balance < p_cost then
    raise exception 'INSUFFICIENT_CREDITS' using errcode = 'P0001';
  end if;

  update public.credit_balances
  set balance = balance - p_cost, updated_at = now()
  where user_id = p_user_id;

  insert into public.rewrites (user_id, input_word_count, credits_charged, tone, audience, format, length)
  values (p_user_id, p_word_count, p_cost, p_tone, p_audience, p_format, p_length)
  returning id into v_rewrite_id;

  insert into public.transactions (user_id, amount, kind, rewrite_id)
  values (p_user_id, -p_cost, 'rewrite', v_rewrite_id);

  return query select v_rewrite_id, v_balance - p_cost;
end;
$$;

-- ---------------------------------------------------------------------------
-- complete_rewrite: mark success and record usage. Stores text only if the user
-- has opted in to history.
-- ---------------------------------------------------------------------------

create or replace function public.complete_rewrite(
  p_rewrite_id uuid,
  p_output_word_count integer,
  p_model text,
  p_input_tokens integer,
  p_output_tokens integer,
  p_input_text text,
  p_output_text text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_save boolean;
begin
  select u.save_history into v_save
  from public.rewrites r join public.users u on u.id = r.user_id
  where r.id = p_rewrite_id;

  update public.rewrites
  set status = 'succeeded',
      output_word_count = p_output_word_count,
      model = p_model,
      input_tokens = p_input_tokens,
      output_tokens = p_output_tokens,
      input_text = case when v_save then p_input_text else null end,
      output_text = case when v_save then p_output_text else null end,
      completed_at = now()
  where id = p_rewrite_id and status = 'pending';
end;
$$;

-- ---------------------------------------------------------------------------
-- refund_rewrite: mark a pending rewrite failed and give the credits back.
-- Idempotent: a rewrite that is no longer pending is left alone.
-- ---------------------------------------------------------------------------

create or replace function public.refund_rewrite(p_rewrite_id uuid, p_error text)
returns integer -- the user's new balance, or null if nothing was refunded
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_cost integer;
  v_balance integer;
begin
  update public.rewrites
  set status = 'failed', error = left(p_error, 500), completed_at = now()
  where id = p_rewrite_id and status = 'pending'
  returning user_id, credits_charged into v_user_id, v_cost;

  if not found then
    return null;
  end if;

  update public.credit_balances
  set balance = balance + v_cost, updated_at = now()
  where user_id = v_user_id
  returning balance into v_balance;

  insert into public.transactions (user_id, amount, kind, rewrite_id)
  values (v_user_id, v_cost, 'refund', p_rewrite_id);

  return v_balance;
end;
$$;

-- Safety net for rewrites left pending by a crashed or timed-out server.
-- Schedule it with pg_cron (see README) or call it manually.
create or replace function public.refund_stale_rewrites(p_older_than interval default interval '15 minutes')
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_count integer := 0;
begin
  for v_id in
    select id from public.rewrites
    where status = 'pending' and created_at < now() - p_older_than
  loop
    if public.refund_rewrite(v_id, 'Timed out') is not null then
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- add_purchased_credits: called by the Stripe webhook after payment succeeds.
-- Idempotent on the Checkout Session id, so Stripe retries never double-credit.
-- ---------------------------------------------------------------------------

create or replace function public.add_purchased_credits(
  p_user_id uuid,
  p_credits integer,
  p_stripe_session_id text,
  p_amount_paid_cents integer,
  p_currency text
)
returns boolean -- true if credits were added, false if this session was already processed
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer;
begin
  if p_credits <= 0 then
    raise exception 'INVALID_CREDITS' using errcode = 'P0001';
  end if;

  insert into public.transactions (user_id, amount, kind, stripe_session_id, amount_paid_cents, currency)
  values (p_user_id, p_credits, 'purchase', p_stripe_session_id, p_amount_paid_cents, p_currency)
  on conflict (stripe_session_id) do nothing;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    return false;
  end if;

  update public.credit_balances
  set balance = balance + p_credits, updated_at = now()
  where user_id = p_user_id;

  if not found then
    raise exception 'NO_ACCOUNT' using errcode = 'P0001';
  end if;

  return true;
end;
$$;

-- Only the server (service role) may run the credit functions.
revoke execute on function public.reserve_rewrite(uuid, integer, integer, text, text, text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.complete_rewrite(uuid, integer, text, integer, integer, text, text) from public, anon, authenticated;
revoke execute on function public.refund_rewrite(uuid, text) from public, anon, authenticated;
revoke execute on function public.refund_stale_rewrites(interval) from public, anon, authenticated;
revoke execute on function public.add_purchased_credits(uuid, integer, text, integer, text) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.reserve_rewrite(uuid, integer, integer, text, text, text, text, integer, integer) to service_role;
grant execute on function public.complete_rewrite(uuid, integer, text, integer, integer, text, text) to service_role;
grant execute on function public.refund_rewrite(uuid, text) to service_role;
grant execute on function public.refund_stale_rewrites(interval) to service_role;
grant execute on function public.add_purchased_credits(uuid, integer, text, integer, text) to service_role;

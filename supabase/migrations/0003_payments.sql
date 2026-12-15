-- Barfi payments (HesabPay): purchases and what they unlock (bought gems, Barfi Plus).
-- Run once in the Supabase SQL editor (or with `supabase db push`), after 0002_gamification.sql.
-- Safe to run again: every statement is idempotent.
--
-- Who writes what:
--   * Only the server (Vercel functions api/pay/create.ts and api/pay/webhook.ts, using the service role key)
--     creates purchases and grants gems / Plus. The app never can: learners only get SELECT on their own rows.
--   * A payment is applied by public.fulfill_purchase() in one transaction, at most once per purchase and
--     at most once per HesabPay transaction id, so webhook retries can never credit twice.
--
-- Entitlements live in their own table rather than on public.profiles, because every signed-in learner
-- can read profiles (leaderboards); a learner's purchases must be visible only to that learner.

-- ---------- purchases: one row per checkout attempt ----------
create table if not exists public.purchases (
  id              uuid primary key default gen_random_uuid(),       -- sent to HesabPay as user_id (merchant reference)
  user_id         uuid not null references auth.users (id) on delete cascade,
  product         text not null check (product in ('gems100', 'plus30')),
  amount_afn      numeric(10, 2) not null check (amount_afn > 0),
  status          text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'review')),
  session_id      text,                                               -- HesabPay checkout session UUID
  transaction_id  text unique,                                        -- HesabPay transaction id: one payment, one purchase
  paid_amount     numeric(10, 2),
  created_at      timestamptz not null default now(),
  paid_at         timestamptz
);
create index if not exists purchases_user_idx on public.purchases (user_id, created_at desc);

alter table public.purchases enable row level security;
drop policy if exists "purchases_select_own" on public.purchases;
create policy "purchases_select_own" on public.purchases
  for select to authenticated using ((select auth.uid()) = user_id);
-- No insert / update / delete policies: only the service role (which bypasses RLS) writes.
revoke all on public.purchases from anon, authenticated;
grant select on public.purchases to authenticated;
grant all on public.purchases to service_role;

-- ---------- entitlements: what a learner has bought ----------
create table if not exists public.entitlements (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  paid_gems    int not null default 0 check (paid_gems >= 0),          -- total gems ever bought (a growing total)
  plus_until   timestamptz,                                           -- Barfi Plus (unlimited energy) lasts until this time
  updated_at   timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists "entitlements_select_own" on public.entitlements;
create policy "entitlements_select_own" on public.entitlements
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.entitlements from anon, authenticated;
grant select on public.entitlements to authenticated;
grant all on public.entitlements to service_role;

-- ---------- fulfill_purchase: apply one verified payment, exactly once ----------
-- Returns 'fulfilled', 'duplicate' (already applied: acknowledge without crediting again),
-- 'not_found', or 'mismatch' (the paid amount is below the product price: kept for review, nothing granted).
create or replace function public.fulfill_purchase(p_purchase uuid, p_transaction text, p_amount numeric)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  p public.purchases%rowtype;
begin
  if p_transaction is null or p_transaction = '' then
    raise exception 'transaction id required';
  end if;
  -- The same HesabPay transaction already paid for a purchase (a retried webhook): nothing more to do.
  if exists (select 1 from public.purchases where transaction_id = p_transaction) then
    return 'duplicate';
  end if;
  select * into p from public.purchases where id = p_purchase for update;
  if not found then return 'not_found'; end if;
  if p.status = 'paid' then return 'duplicate'; end if;
  if p_amount is null or p_amount < p.amount_afn then
    update public.purchases set status = 'review', transaction_id = p_transaction, paid_amount = p_amount where id = p.id;
    return 'mismatch';
  end if;

  update public.purchases
     set status = 'paid', transaction_id = p_transaction, paid_amount = p_amount, paid_at = now()
   where id = p.id;

  insert into public.entitlements (user_id) values (p.user_id) on conflict (user_id) do nothing;
  if p.product = 'gems100' then
    update public.entitlements set paid_gems = paid_gems + 100, updated_at = now() where user_id = p.user_id;
  elsif p.product = 'plus30' then
    -- 30 days from now, or added to a Plus period that is still running. No automatic renewal.
    update public.entitlements
       set plus_until = greatest(coalesce(plus_until, now()), now()) + interval '30 days', updated_at = now()
     where user_id = p.user_id;
  end if;
  return 'fulfilled';
end $$;

-- Only the server may call it.
revoke all on function public.fulfill_purchase(uuid, text, numeric) from public, anon, authenticated;
grant execute on function public.fulfill_purchase(uuid, text, numeric) to service_role;

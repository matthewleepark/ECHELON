-- Echelon initial schema.
-- Every table has Row Level Security. Signed-in users may only READ their own rows.
-- All writes go through server code using the service role, which bypasses RLS.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 24),
  credits integer not null default 100 check (credits >= 0),
  streak integer not null default 0 check (streak >= 0),
  total_dues_this_streak integer not null default 0 check (total_dues_this_streak >= 0),
  status_score numeric not null default 0,
  tier text not null default 'Commoner'
    check (tier in ('Commoner', 'Gentry', 'Aristocrat', 'Elite', 'Sovereign')),
  cycle_end_day integer not null,
  last_checkin date,
  concierge_condition text not null check (concierge_condition in ('tiered', 'neutral')),
  invite_code text not null unique,
  invited_by uuid references public.profiles (id) on delete set null,
  consent_version text not null,
  age_confirmed boolean not null check (age_confirmed),
  version integer not null default 0,
  created_at timestamptz not null default now()
);
create index profiles_status_score_idx on public.profiles (status_score desc);
create index profiles_cycle_end_day_idx on public.profiles (cycle_end_day);

create table public.credits_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null,
  reason text not null check (reason in ('signup_bonus', 'checkin', 'invite_bonus', 'dues', 'unlock')),
  balance_after integer not null check (balance_after >= 0),
  created_at timestamptz not null default now()
);
create index credits_ledger_user_idx on public.credits_ledger (user_id, created_at desc);

create table public.dues_payments (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  amount integer not null check (amount >= 20),
  cycle_end_day integer not null,
  created_at timestamptz not null default now(),
  unique (user_id, cycle_end_day)
);

create table public.unlocks (
  id bigint generated always as identity primary key,
  viewer_id uuid not null references public.profiles (id) on delete cascade,
  target_id uuid not null references public.profiles (id) on delete cascade,
  viewer_tier text not null,
  target_tier text not null,
  cost integer not null check (cost > 0),
  created_at timestamptz not null default now(),
  check (viewer_id <> target_id)
);
create index unlocks_viewer_idx on public.unlocks (viewer_id, target_id);

create table public.connections (
  id bigint generated always as identity primary key,
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id),
  unique (requester_id, addressee_id)
);
create index connections_addressee_idx on public.connections (addressee_id, status);

create table public.concierge_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  count integer not null default 0 check (count >= 0),
  greeting text,
  greeting_tier text,
  primary key (user_id, day)
);

-- Research events. user_id only, never names, emails, or user-written text.
-- user_id is null only for the anonymous account_deleted event.
create table public.events (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete cascade,
  type text not null,
  props jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index events_type_idx on public.events (type, created_at);

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.credits_ledger enable row level security;
alter table public.dues_payments enable row level security;
alter table public.unlocks enable row level security;
alter table public.connections enable row level security;
alter table public.concierge_usage enable row level security;
alter table public.events enable row level security;

create policy "read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "read own ledger" on public.credits_ledger
  for select to authenticated using (user_id = auth.uid());
create policy "read own dues" on public.dues_payments
  for select to authenticated using (user_id = auth.uid());
create policy "read own unlocks" on public.unlocks
  for select to authenticated using (viewer_id = auth.uid());
create policy "read own connections" on public.connections
  for select to authenticated using (requester_id = auth.uid() or addressee_id = auth.uid());
create policy "read own concierge usage" on public.concierge_usage
  for select to authenticated using (user_id = auth.uid());
-- events: no policies, so only the service role can read or write them.

-- ---------- Atomic economy changes ----------
-- Applies a profile change only if nobody else changed the profile first
-- (optimistic concurrency on `version`), and writes the ledger rows, events,
-- and dues/unlock records in the same transaction. Returns false on a conflict.
create function public.commit_economy_change(
  p_user uuid,
  p_expected_version integer,
  p_patch jsonb,
  p_ledger jsonb default '[]'::jsonb,
  p_events jsonb default '[]'::jsonb,
  p_dues jsonb default null,
  p_unlock jsonb default null
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update profiles set
    credits = coalesce((p_patch->>'credits')::integer, credits),
    streak = coalesce((p_patch->>'streak')::integer, streak),
    total_dues_this_streak = coalesce((p_patch->>'total_dues_this_streak')::integer, total_dues_this_streak),
    status_score = coalesce((p_patch->>'status_score')::numeric, status_score),
    tier = coalesce(p_patch->>'tier', tier),
    cycle_end_day = coalesce((p_patch->>'cycle_end_day')::integer, cycle_end_day),
    last_checkin = coalesce((p_patch->>'last_checkin')::date, last_checkin),
    version = version + 1
  where id = p_user and version = p_expected_version;

  if not found then
    return false;
  end if;

  insert into credits_ledger (user_id, delta, reason, balance_after)
  select p_user, (r->>'delta')::integer, r->>'reason', (r->>'balance_after')::integer
  from jsonb_array_elements(p_ledger) as r;

  insert into events (user_id, type, props)
  select p_user, e->>'type', coalesce(e->'props', '{}'::jsonb)
  from jsonb_array_elements(p_events) as e;

  if p_dues is not null then
    insert into dues_payments (user_id, amount, cycle_end_day)
    values (p_user, (p_dues->>'amount')::integer, (p_dues->>'cycle_end_day')::integer);
  end if;

  if p_unlock is not null then
    insert into unlocks (viewer_id, target_id, viewer_tier, target_tier, cost)
    values (p_user, (p_unlock->>'target_id')::uuid, p_unlock->>'viewer_tier',
            p_unlock->>'target_tier', (p_unlock->>'cost')::integer);
  end if;

  return true;
end;
$$;

revoke all on function public.commit_economy_change(uuid, integer, jsonb, jsonb, jsonb, jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function public.commit_economy_change(uuid, integer, jsonb, jsonb, jsonb, jsonb, jsonb)
  to service_role;

-- ---------- Analysis export ----------
-- Hashed user IDs for analysis exports. Service role only.
create view public.analysis_events with (security_invoker = true) as
  select id, md5(coalesce(user_id::text, 'deleted')) as user_hash, type, props, created_at
  from public.events;
revoke all on public.analysis_events from anon, authenticated;

-- Runs the migrations against plain Postgres with a minimal stand-in for Supabase's
-- auth schema and roles, then checks RLS and commit_economy_change.
-- Usage: psql -v ON_ERROR_STOP=1 -f supabase/tests/migration_test.sql (from the repo root)
\set ON_ERROR_STOP 1

-- Supabase stand-ins
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

\i supabase/migrations/0001_init.sql

-- Two users
insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.profiles (id, display_name, cycle_end_day, concierge_condition, invite_code, consent_version, age_confirmed)
values
  ('00000000-0000-0000-0000-00000000000a', 'Alice', 100, 'tiered', 'AAAA1111', 'v1', true),
  ('00000000-0000-0000-0000-00000000000b', 'Bob', 100, 'neutral', 'BBBB2222', 'v1', true);

-- 1. commit_economy_change applies a change and writes ledger, events, dues
do $$
declare ok boolean;
begin
  ok := public.commit_economy_change(
    '00000000-0000-0000-0000-00000000000a', 0,
    '{"credits": 80, "streak": 1, "total_dues_this_streak": 20, "status_score": 25, "cycle_end_day": 103}',
    '[{"delta": -20, "reason": "dues", "balance_after": 80}]',
    '[{"type": "dues_paid", "props": {"amount": 20}}]',
    '{"amount": 20, "cycle_end_day": 100}');
  assert ok, 'first commit should succeed';
  assert (select credits from profiles where display_name = 'Alice') = 80, 'credits updated';
  assert (select version from profiles where display_name = 'Alice') = 1, 'version bumped';
  assert (select count(*) from credits_ledger) = 1, 'ledger row written';
  assert (select count(*) from events where type = 'dues_paid') = 1, 'event written';
  assert (select count(*) from dues_payments) = 1, 'dues row written';
end $$;

-- 2. A stale version is rejected and nothing is written
do $$
declare ok boolean;
begin
  ok := public.commit_economy_change(
    '00000000-0000-0000-0000-00000000000a', 0, '{"credits": 5}',
    '[{"delta": -75, "reason": "dues", "balance_after": 5}]');
  assert not ok, 'stale version must be rejected';
  assert (select credits from profiles where display_name = 'Alice') = 80, 'credits unchanged';
  assert (select count(*) from credits_ledger) = 1, 'no extra ledger row';
end $$;

-- 3. Credits can never go negative
do $$
begin
  begin
    perform public.commit_economy_change('00000000-0000-0000-0000-00000000000a', 1, '{"credits": -1}');
    assert false, 'negative credits should fail';
  exception when check_violation then null;
  end;
end $$;

-- 4. RLS: a signed-in user sees only their own rows
set role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
do $$
begin
  assert (select count(*) from profiles) = 1, 'Bob sees only his own profile';
  assert (select display_name from profiles) = 'Bob', 'and it is Bob';
  assert (select count(*) from credits_ledger) = 0, 'Bob cannot see Alice''s ledger';
  assert (select count(*) from events) = 0, 'events are hidden from users';
end $$;

-- 5. Signed-in users cannot write directly
do $$
begin
  begin
    update profiles set credits = 99999;
    assert (select credits from profiles) = 100, 'update must not change anything';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.commit_economy_change('00000000-0000-0000-0000-00000000000b', 0, '{"credits": 99999}');
    assert false, 'authenticated must not call commit_economy_change';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- 6. Deleting the auth user removes every row that belongs to them
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
do $$
begin
  assert (select count(*) from profiles) = 1, 'profile deleted';
  assert (select count(*) from credits_ledger) = 0, 'ledger deleted';
  assert (select count(*) from events) = 0, 'events deleted';
  assert (select count(*) from dues_payments) = 0, 'dues deleted';
end $$;

\echo 'ALL MIGRATION TESTS PASSED'

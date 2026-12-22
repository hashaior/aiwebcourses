-- Access rules, tested against the real policies. Runs in one transaction and
-- rolls back, so it leaves nothing behind. Run with: npm run test:db
\set ON_ERROR_STOP on
\set QUIET on
begin;

create function pg_temp.ok(cond boolean, name text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'FAIL: %', name; end if;
  raise notice 'ok - %', name;
end $$;
-- Runs a statement and returns rows affected, or -1 when it is denied.
create function pg_temp.try(q text) returns int language plpgsql as $$
declare n int;
begin
  execute q; get diagnostics n = row_count; return n;
exception when insufficient_privilege then return -1;
end $$;
create function pg_temp.login(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    case when p is null then '{"role":"anon"}'
    else json_build_object('sub', p, 'role', 'authenticated')::text end, true);
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), true);
end $$;
do $$ begin
  execute format('grant usage on schema %s to anon, authenticated', pg_my_temp_schema()::regnamespace);
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.invalid', '{}'),
  ('00000000-0000-0000-0000-0000000000b1', 'owner@test.invalid', '{"full_name":"Owner","role":"admin"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'other@test.invalid', '{}');
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a1';
insert into courses (id, slug, title, is_published) values ('10000000-0000-0000-0000-000000000001', 'rls-test', 'c', true);
insert into modules (id, course_id, title) values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'm');
insert into lessons (id, module_id, title, is_published, is_free_preview) values
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'free', true, true),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'paid', true, false),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'draft', false, true);
insert into lesson_videos (lesson_id, provider, ref) select id, 'youtube', 'x' from lessons where module_id = '20000000-0000-0000-0000-000000000001';
insert into lesson_files (lesson_id, name, storage_path) values
  ('30000000-0000-0000-0000-000000000002', 'f', 'rls-test/f.pdf');
insert into course_access (user_id, course_id) values
  ('00000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000001');

select pg_temp.ok((select role = 'student' and full_name = 'Owner' from profiles where email = 'owner@test.invalid'),
  'signup creates a student profile, and metadata cannot set the role');

-- anonymous visitor
set local role anon; select pg_temp.login(null);
select pg_temp.ok((select array_agg(title) = '{free}' from lessons where module_id = '20000000-0000-0000-0000-000000000001'), 'anon sees only the free lesson');
select pg_temp.ok((select jsonb_array_length(get_curriculum('10000000-0000-0000-0000-000000000001') -> 0 -> 'lessons') = 2), 'curriculum lists published lessons only');
select pg_temp.ok((select count(*) = 0 from lesson_files), 'anon sees no paid files');
select pg_temp.ok(pg_temp.try('select * from lesson_videos') = -1, 'anon cannot read video references');
select pg_temp.ok(pg_temp.try('select * from profiles') = -1, 'anon cannot read profiles');
select pg_temp.ok(pg_temp.try('select admin_stats()') = -1, 'anon cannot read stats');

-- signed in, no access
reset role; set local role authenticated; select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select pg_temp.ok(not can_view_lesson('30000000-0000-0000-0000-000000000002'), 'no access: paid lesson is closed');
select pg_temp.ok((select count(*) = 1 from profiles), 'user sees only their own profile');
select pg_temp.ok((select count(*) = 0 from course_access), 'user cannot see access of others');
select pg_temp.ok((select count(*) = 0 from lesson_videos), 'student cannot read video references');
select pg_temp.ok(pg_temp.try($$insert into course_access (user_id, course_id) values ('00000000-0000-0000-0000-0000000000c1','10000000-0000-0000-0000-000000000001')$$) = -1, 'user cannot grant themselves access');
select pg_temp.ok(pg_temp.try($$update profiles set role = 'admin'$$) = -1, 'user cannot become admin');
select pg_temp.ok(pg_temp.try($$update profiles set full_name = 'x'$$) = 1, 'user edits only their own name');
select pg_temp.ok(pg_temp.try($$update courses set price_agorot = 1$$) = 0, 'user cannot change a price');
select pg_temp.ok(pg_temp.try($$update site_settings set brand_name = 'x'$$) = 0, 'user cannot change settings');
select pg_temp.ok(pg_temp.try($$insert into lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000c1','30000000-0000-0000-0000-000000000002')$$) = -1, 'no progress on a closed lesson');
select pg_temp.ok(pg_temp.try($$insert into lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000b1','30000000-0000-0000-0000-000000000001')$$) = -1, 'no writing progress for someone else');
select pg_temp.ok(pg_temp.try('select admin_stats()') = -1, 'student cannot read stats');
select pg_temp.ok(pg_temp.try($$select reorder_lessons('20000000-0000-0000-0000-000000000001', '{}')$$) = -1, 'student cannot reorder');

-- owner
reset role; set local role authenticated; select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select pg_temp.ok((select count(*) = 2 from lessons where module_id = '20000000-0000-0000-0000-000000000001'), 'owner sees every published lesson, no drafts');
select pg_temp.ok((select count(*) = 1 from lesson_files), 'owner sees the files');
select pg_temp.ok((select count(*) = 0 from lesson_videos), 'owner cannot read raw video references');
select pg_temp.ok(pg_temp.try($$insert into lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000b1','30000000-0000-0000-0000-000000000002')$$) = 1, 'owner saves progress');

-- lifetime access
reset role;
update courses set is_published = false where slug = 'rls-test';
update lessons set is_published = true, is_free_preview = false where id = '30000000-0000-0000-0000-000000000003';
set local role authenticated; select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select pg_temp.ok((select count(*) = 1 from courses where slug = 'rls-test'), 'owner keeps an unpublished course');
select pg_temp.ok(can_view_lesson('30000000-0000-0000-0000-000000000003'), 'owner gets newly published lessons');
reset role; set local role anon; select pg_temp.login(null);
select pg_temp.ok((select count(*) = 0 from courses where slug = 'rls-test'), 'anon does not see an unpublished course');
select pg_temp.ok(not can_view_lesson('30000000-0000-0000-0000-000000000001'), 'free preview closes with the course');
reset role;
select pg_temp.ok(not exists (select 1 from information_schema.columns where table_name = 'course_access' and column_name ~ 'expir'), 'access has no expiry');
do $$ begin
  delete from courses where slug = 'rls-test';
  raise exception 'FAIL: deleted a course that has owners';
exception when foreign_key_violation or restrict_violation then raise notice 'ok - a course with owners cannot be deleted';
end $$;

-- revoked
update course_access set revoked_at = now() where user_id = '00000000-0000-0000-0000-0000000000b1';
set local role authenticated; select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select pg_temp.ok((select count(*) = 0 from lessons where module_id = '20000000-0000-0000-0000-000000000001'), 'revoking closes the lessons at once');
select pg_temp.ok(pg_temp.try($$update course_access set revoked_at = null$$) = 0, 'user cannot undo a revocation');

-- admin
reset role; set local role authenticated; select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
select pg_temp.ok((select count(*) = 3 from lessons where module_id = '20000000-0000-0000-0000-000000000001'), 'admin sees everything');
select pg_temp.ok(pg_temp.try($$update courses set price_agorot = 49900 where slug = 'rls-test'$$) = 1, 'admin changes a price');
select reorder_lessons('20000000-0000-0000-0000-000000000001', array['30000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002']::uuid[]);
select pg_temp.ok((select position = 1 from lessons where title = 'draft' and module_id = '20000000-0000-0000-0000-000000000001'), 'admin reorders lessons');
reset role;
rollback;
\echo 'All database access tests passed.'

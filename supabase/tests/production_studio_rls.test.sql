begin;
select plan(13);

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'production-owner-a@example.test', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'production-owner-b@example.test', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb),
  ('33333333-3333-4333-8333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'production-nonadmin@example.test', '', now(), now(), now(), '{}'::jsonb, '{}'::jsonb);

insert into public.media_admins (user_id)
values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');

set local role anon;
select throws_ok(
  $$select * from public.production_projects$$,
  '42501', null,
  'anonymous users cannot reach private production projects'
);
reset role;

select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select is(
  (select count(*)::integer from public.production_projects), 0,
  'authenticated non-admins cannot read production projects'
);
select throws_ok(
  $$insert into public.production_projects (owner_id, title) values ('33333333-3333-4333-8333-333333333333', 'Not an admin')$$,
  '42501', null,
  'authenticated non-admins cannot create production projects'
);

select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$insert into public.production_projects (id, owner_id, title) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Owner A production')$$,
  'a media admin can create their own private project'
);
select results_eq(
  $$select id from public.production_projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  $$values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'::uuid)$$,
  'a media admin can read their own project'
);
select lives_ok(
  $$insert into storage.objects (bucket_id, name) values ('production-studio-private', '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/ref.png')$$,
  'a media admin can upload into their own private storage prefix'
);

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select is(
  (select count(*)::integer from public.production_projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'), 0,
  'a different media admin cannot read another owner project'
);
select throws_ok(
  $$insert into public.production_jobs (project_id, owner_id, job_type) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'assemble-timeline-preview')$$,
  '42501', null,
  'a media admin cannot attach a job to another owner project'
);
select is(
  (select count(*)::integer from storage.objects where bucket_id = 'production-studio-private' and name like '11111111-1111-4111-8111-111111111111/%'), 0,
  'a different media admin cannot read another owner private reference'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('production-studio-private', '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/forbidden.png')$$,
  '42501', null,
  'a media admin cannot upload into another owner private prefix'
);
select lives_ok(
  $$insert into public.production_projects (id, owner_id, title) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'Owner B production')$$,
  'another media admin can create a project in their own account'
);
select results_eq(
  $$select id from public.production_projects where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$,
  $$values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid)$$,
  'the second media admin can read their own project'
);
select throws_ok(
  $$insert into public.production_jobs (project_id, owner_id, job_type, provider, estimated_cost_usd) values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'assemble-timeline-preview', 'api', 0)$$,
  '23514', null,
  'paid or remote adapters cannot enter the job queue in this increment'
);

select * from finish();
rollback;

-- Private, owner-scoped project data and workflow records for the Upper Room Production Studio.
create table if not exists public.production_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled production' check (char_length(btrim(title)) between 1 and 160),
  script text not null default '' check (char_length(script) <= 100000),
  document jsonb not null default '{"version":1,"aspectRatio":"16:9","frameRate":24,"budgetLimitUsd":0,"shots":[],"references":[],"timeline":[]}'::jsonb
    check (jsonb_typeof(document) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table if not exists public.production_jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  job_type text not null check (job_type in ('assemble-timeline-preview')),
  -- This increment can only persist and run the free browser adapter. A later adapter needs a reviewed schema change.
  provider text not null default 'browser-local' check (provider = 'browser-local'),
  status text not null default 'awaiting_approval' check (status in ('awaiting_approval', 'queued', 'running', 'completed', 'cancelled', 'failed', 'blocked_by_budget')),
  approval_required boolean not null default true check (approval_required),
  estimated_cost_usd numeric(10,2) not null default 0 check (estimated_cost_usd = 0),
  budget_limit_usd numeric(10,2) not null default 0 check (budget_limit_usd >= 0),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  result jsonb check (result is null or jsonb_typeof(result) = 'object'),
  error_message text check (error_message is null or char_length(error_message) <= 1000),
  approved_at timestamptz,
  cancel_requested_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, owner_id) references public.production_projects(id, owner_id) on delete cascade
);

create index if not exists production_projects_owner_updated_idx
  on public.production_projects(owner_id, updated_at desc);
create index if not exists production_jobs_owner_project_created_idx
  on public.production_jobs(owner_id, project_id, created_at desc);

drop trigger if exists production_projects_updated_at on public.production_projects;
create trigger production_projects_updated_at
  before update on public.production_projects
  for each row execute function public.set_media_updated_at();
drop trigger if exists production_jobs_updated_at on public.production_jobs;
create trigger production_jobs_updated_at
  before update on public.production_jobs
  for each row execute function public.set_media_updated_at();

alter table public.production_projects enable row level security;
alter table public.production_jobs enable row level security;
revoke all on table public.production_projects, public.production_jobs from anon, authenticated;
grant select, insert, update, delete on table public.production_projects, public.production_jobs to authenticated;

drop policy if exists "Media admins can read their production projects" on public.production_projects;
create policy "Media admins can read their production projects"
  on public.production_projects for select to authenticated
  using (private.is_media_admin() and owner_id = (select auth.uid()));
drop policy if exists "Media admins can create their production projects" on public.production_projects;
create policy "Media admins can create their production projects"
  on public.production_projects for insert to authenticated
  with check (private.is_media_admin() and owner_id = (select auth.uid()));
drop policy if exists "Media admins can update their production projects" on public.production_projects;
create policy "Media admins can update their production projects"
  on public.production_projects for update to authenticated
  using (private.is_media_admin() and owner_id = (select auth.uid()))
  with check (private.is_media_admin() and owner_id = (select auth.uid()));
drop policy if exists "Media admins can delete their production projects" on public.production_projects;
create policy "Media admins can delete their production projects"
  on public.production_projects for delete to authenticated
  using (private.is_media_admin() and owner_id = (select auth.uid()));

drop policy if exists "Media admins can read their production jobs" on public.production_jobs;
create policy "Media admins can read their production jobs"
  on public.production_jobs for select to authenticated
  using (private.is_media_admin() and owner_id = (select auth.uid()));
drop policy if exists "Media admins can create their production jobs" on public.production_jobs;
create policy "Media admins can create their production jobs"
  on public.production_jobs for insert to authenticated
  with check (
    private.is_media_admin()
    and owner_id = (select auth.uid())
    and exists (
      select 1 from public.production_projects as project
      where project.id = project_id and project.owner_id = (select auth.uid())
    )
  );
drop policy if exists "Media admins can update their production jobs" on public.production_jobs;
create policy "Media admins can update their production jobs"
  on public.production_jobs for update to authenticated
  using (private.is_media_admin() and owner_id = (select auth.uid()))
  with check (private.is_media_admin() and owner_id = (select auth.uid()));
drop policy if exists "Media admins can delete their production jobs" on public.production_jobs;
create policy "Media admins can delete their production jobs"
  on public.production_jobs for delete to authenticated
  using (private.is_media_admin() and owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'production-studio-private', 'production-studio-private', false, 52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Media admins can read their private production assets" on storage.objects;
create policy "Media admins can read their private production assets"
  on storage.objects for select to authenticated
  using (bucket_id = 'production-studio-private' and private.is_media_admin() and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Media admins can upload their private production assets" on storage.objects;
create policy "Media admins can upload their private production assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'production-studio-private' and private.is_media_admin() and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Media admins can update their private production assets" on storage.objects;
create policy "Media admins can update their private production assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'production-studio-private' and private.is_media_admin() and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'production-studio-private' and private.is_media_admin() and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "Media admins can delete their private production assets" on storage.objects;
create policy "Media admins can delete their private production assets"
  on storage.objects for delete to authenticated
  using (bucket_id = 'production-studio-private' and private.is_media_admin() and (storage.foldername(name))[1] = (select auth.uid())::text);

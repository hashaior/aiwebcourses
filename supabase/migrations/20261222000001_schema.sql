-- AI Video Academy: core schema.
-- Rule of thumb: every table has RLS on, and grants are explicit.

create type public.user_role as enum ('student', 'admin');
create type public.access_source as enum ('manual', 'purchase');
create type public.video_provider as enum ('bunny', 'youtube', 'vimeo', 'file');

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  role public.user_role not null default 'student',
  created_at timestamptz not null default now()
);
create index profiles_created_idx on public.profiles (created_at desc);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 200),
  subtitle text not null default '',
  description text not null default '',
  thumbnail_url text,
  price_agorot integer check (price_agorot >= 0), -- null: price not decided yet
  currency text not null default 'ILS',
  is_published boolean not null default false,
  position integer not null default 0,
  -- landing-page lists, each an array of {"title": "...", "text": "..."}
  outcomes jsonb not null default '[]' check (jsonb_typeof(outcomes) = 'array'),
  benefits jsonb not null default '[]' check (jsonb_typeof(benefits) = 'array'),
  audience jsonb not null default '[]' check (jsonb_typeof(audience) = 'array'),
  faqs jsonb not null default '[]' check (jsonb_typeof(faqs) = 'array'),
  created_at timestamptz not null default now()
);

create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  position integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create index modules_course_idx on public.modules (course_id, position);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text not null default '',
  thumbnail_url text,
  duration_seconds integer check (duration_seconds >= 0),
  position integer not null default 0,
  is_published boolean not null default false,
  is_free_preview boolean not null default false,
  created_at timestamptz not null default now()
);
create index lessons_module_idx on public.lessons (module_id, position);

-- Where the video lives. Kept apart from lessons so that a student can never
-- read it: only admins and the server see this table.
create table public.lesson_videos (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  provider public.video_provider not null,
  ref text not null, -- Bunny GUID, YouTube/Vimeo id, or https file URL
  ready boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.lesson_files (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  storage_path text not null unique,
  size_bytes bigint not null default 0,
  created_at timestamptz not null default now()
);
create index lesson_files_lesson_idx on public.lesson_files (lesson_id);

-- Lifetime access: there is deliberately no expiry column. Access ends only
-- when somebody sets revoked_at. "on delete restrict" stops a course that
-- customers own from being deleted.
create table public.course_access (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete restrict,
  source public.access_source not null default 'manual',
  granted_by uuid references public.profiles (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  note text not null default '',
  unique (user_id, course_id)
);
create index course_access_course_idx on public.course_access (course_id);

create table public.lesson_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  caption text not null default '',
  poster_url text,
  video_url text,
  is_published boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null check (char_length(author) between 1 and 120),
  role text not null default '',
  quote text not null check (char_length(quote) between 1 and 2000),
  is_published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.site_settings (
  id smallint primary key default 1 check (id = 1), -- exactly one row
  brand_name text not null default 'AI Video Academy',
  logo_url text,
  hero_title text not null default '',
  hero_text text not null default '',
  contact_email text not null default '',
  contact_phone text not null default '',
  whatsapp text not null default '',
  instagram_url text not null default '',
  youtube_url text not null default '',
  tiktok_url text not null default '',
  business_details text not null default '',
  terms text not null default '',
  privacy text not null default '',
  refunds text not null default '',
  accessibility text not null default ''
);
insert into public.site_settings (id) values (1);

-- ------------------------------------------------------------- functions
-- security definer + empty search_path: these read tables the caller may not.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function public.has_course_access(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.course_access
    where user_id = (select auth.uid()) and course_id = p_course and revoked_at is null
  );
$$;

-- The single definition of "may this person watch this lesson".
create function public.can_view_lesson(p_lesson uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_admin() or exists (
    select 1
    from public.lessons l
    join public.modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id
    where l.id = p_lesson
      and l.is_published and m.is_published
      and (public.has_course_access(c.id) or (l.is_free_preview and c.is_published))
  );
$$;

-- Public table of contents: titles only, never descriptions or video data.
create function public.get_curriculum(p_course uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', m.id, 'title', m.title, 'description', m.description,
    'lessons', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', l.id, 'title', l.title,
        'duration_seconds', l.duration_seconds,
        'is_free_preview', l.is_free_preview
      ) order by l.position, l.created_at), '[]'::jsonb)
      from public.lessons l where l.module_id = m.id and l.is_published
    )
  ) order by m.position, m.created_at), '[]'::jsonb)
  from public.modules m
  join public.courses c on c.id = m.course_id
  where m.course_id = p_course and m.is_published and c.is_published;
$$;

create function public.reorder_modules(p_course uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.modules m set position = o.ord
  from unnest(p_ids) with ordinality as o(id, ord)
  where m.id = o.id and m.course_id = p_course;
end $$;

create function public.reorder_lessons(p_module uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.lessons l set position = o.ord
  from unnest(p_ids) with ordinality as o(id, ord)
  where l.id = o.id and l.module_id = p_module;
end $$;

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'students', (select count(*) from public.profiles where role = 'student'),
    'new_30d', (select count(*) from public.profiles
                where role = 'student' and created_at > now() - interval '30 days'),
    'with_access', (select count(distinct a.user_id) from public.course_access a
                    join public.profiles p on p.id = a.user_id
                    where a.revoked_at is null and p.role = 'student'),
    'started', (select count(distinct g.user_id) from public.lesson_progress g
                join public.lessons l on l.id = g.lesson_id
                join public.modules m on m.id = l.module_id
                join public.course_access a on a.user_id = g.user_id
                  and a.course_id = m.course_id and a.revoked_at is null
                join public.profiles p on p.id = g.user_id and p.role = 'student'),
    'active_7d', (select count(distinct g.user_id) from public.lesson_progress g
                  join public.profiles p on p.id = g.user_id and p.role = 'student'
                  where g.updated_at > now() - interval '7 days'),
    'completed_lessons', (select count(*) from public.lesson_progress g
                          join public.profiles p on p.id = g.user_id and p.role = 'student'
                          where g.completed_at is not null)
  );
end $$;

-- -------------------------------------------------------------- triggers

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id, coalesce(new.email, ''),
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120),
    left(coalesce(new.raw_user_meta_data ->> 'phone', ''), 30)
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger lesson_progress_touch before insert or update on public.lesson_progress
  for each row execute function public.touch_updated_at();
create trigger lesson_videos_touch before update on public.lesson_videos
  for each row execute function public.touch_updated_at();

-- ------------------------------------------------------------------- RLS

alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_videos enable row level security;
alter table public.lesson_files enable row level security;
alter table public.course_access enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.gallery_items enable row level security;
alter table public.testimonials enable row level security;
alter table public.site_settings enable row level security;

create policy "own profile or admin" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- An owner keeps seeing a course even after it is unpublished (lifetime access).
create policy "published or owned" on public.courses for select to anon, authenticated
  using (is_published or public.has_course_access(id));
create policy "admin all" on public.courses for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "published in visible course" on public.modules for select to anon, authenticated
  using (is_published and exists (select 1 from public.courses c where c.id = course_id));
create policy "admin all" on public.modules for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "viewable lessons" on public.lessons for select to anon, authenticated
  using (public.can_view_lesson(id));
create policy "admin all" on public.lessons for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admin all" on public.lesson_videos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "files of viewable lessons" on public.lesson_files for select to anon, authenticated
  using (public.can_view_lesson(lesson_id));
create policy "admin all" on public.lesson_files for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "own access" on public.course_access for select to authenticated
  using (user_id = (select auth.uid()));
create policy "admin all" on public.course_access for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "read own or admin" on public.lesson_progress for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "insert own" on public.lesson_progress for insert to authenticated
  with check (user_id = (select auth.uid()) and public.can_view_lesson(lesson_id));
create policy "update own" on public.lesson_progress for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.can_view_lesson(lesson_id));

create policy "published" on public.gallery_items for select to anon, authenticated using (is_published);
create policy "admin all" on public.gallery_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "published" on public.testimonials for select to anon, authenticated using (is_published);
create policy "admin all" on public.testimonials for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read" on public.site_settings for select to anon, authenticated using (true);
create policy "admin update" on public.site_settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------------------------------------------------------------- grants

revoke all on all tables in schema public from anon, authenticated;
grant select on public.courses, public.modules, public.lessons, public.lesson_files,
  public.gallery_items, public.testimonials, public.site_settings to anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated; -- never role or email
grant select, insert, update on public.lesson_progress to authenticated;
grant insert, update, delete on public.courses, public.modules, public.lessons, public.lesson_files,
  public.gallery_items, public.testimonials to authenticated;
grant select, insert, update, delete on public.lesson_videos, public.course_access to authenticated;
grant update on public.site_settings to authenticated;
grant all on all tables in schema public to service_role;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin(), public.has_course_access(uuid),
  public.can_view_lesson(uuid), public.get_curriculum(uuid) to anon, authenticated, service_role;
grant execute on function public.reorder_modules(uuid, uuid[]), public.reorder_lessons(uuid, uuid[]),
  public.admin_stats() to authenticated, service_role;

-- --------------------------------------------------------------- storage
-- No storage policies on purpose: uploads use short-lived signed URLs that the
-- server issues to admins, and private downloads use signed URLs as well.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 52428800, array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm']),
  ('lesson-files', 'lesson-files', false, 52428800, array['application/pdf', 'application/zip',
    'application/x-zip-compressed', 'image/png', 'image/jpeg', 'text/plain'])
on conflict (id) do nothing;

-- Academia Creativa: esquema inicial
-- Basado en el doc de Notion "Organización de BBDD para Academia Creativa"
-- (tablas Course y Module), ampliado con perfiles, lecciones, inscripciones
-- y progreso por lección.

-- ---------------------------------------------------------------------------
-- Perfiles (alumnos y profesores), enlazados a auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  role text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  created_at timestamptz not null default now()
);

comment on table public.profiles is 'Datos públicos de cada usuario. role: student | teacher | admin.';

-- Crea el perfil automáticamente al registrarse
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Cursos (Notion: Course)
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid references public.profiles (id) on delete set null,   -- teacher_id
  slug text not null unique,
  title text not null,
  type text,                                                          -- course_type
  description text,                                                   -- course_description
  image_url text,                                                     -- course_img
  price numeric(10, 2) not null default 0 check (price >= 0),         -- course_price
  offer_price numeric(10, 2) check (offer_price >= 0),                -- course_offer_price
  duration_minutes integer check (duration_minutes >= 0),             -- course_duration
  video_duration_minutes integer check (video_duration_minutes >= 0), -- course_video_duration
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index courses_teacher_id_idx on public.courses (teacher_id);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger courses_set_updated_at
  before update on public.courses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Módulos (Notion: Module). Un curso tiene varios módulos.
-- ---------------------------------------------------------------------------
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,                                                -- module_tittle
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index modules_course_id_idx on public.modules (course_id, position);

-- ---------------------------------------------------------------------------
-- Lecciones. Un módulo tiene varias lecciones.
-- ---------------------------------------------------------------------------
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules (id) on delete cascade,
  title text not null,
  content text,
  video_url text,
  position integer not null default 0,
  duration_minutes integer check (duration_minutes >= 0),
  is_free_preview boolean not null default false,
  created_at timestamptz not null default now()
);

create index lessons_module_id_idx on public.lessons (module_id, position);

-- ---------------------------------------------------------------------------
-- Inscripciones (Notion: course_registration_date y course_done)
-- ---------------------------------------------------------------------------
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  registered_at timestamptz not null default now(),                  -- course_registration_date
  completed_at timestamptz,                                           -- course_done (null = no terminado)
  unique (student_id, course_id)
);

create index enrollments_course_id_idx on public.enrollments (course_id);

-- ---------------------------------------------------------------------------
-- Progreso por lección
-- ---------------------------------------------------------------------------
create table public.lesson_progress (
  student_id uuid not null references public.profiles (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

create index lesson_progress_lesson_id_idx on public.lesson_progress (lesson_id);

-- ---------------------------------------------------------------------------
-- Funciones auxiliares para RLS (security definer para evitar recursión)
-- ---------------------------------------------------------------------------
create function public.is_course_teacher(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id and c.teacher_id = (select auth.uid())
  );
$$;

create function public.is_enrolled(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enrollments e
    where e.course_id = p_course_id and e.student_id = (select auth.uid())
  );
$$;

create function public.is_course_visible(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and (c.is_published or c.teacher_id = (select auth.uid()))
  );
$$;

create function public.module_course_id(p_module_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.course_id from public.modules m where m.id = p_module_id;
$$;

create function public.lesson_course_id(p_lesson_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.course_id
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where l.id = p_lesson_id;
$$;

create function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role in ('teacher', 'admin')
  );
$$;

-- Temario público de un curso (títulos sin contenido ni vídeo),
-- para mostrarlo en la ficha aunque el alumno no esté inscrito.
create function public.get_course_outline(p_course_id uuid)
returns table (
  module_id uuid,
  module_title text,
  module_position integer,
  lesson_id uuid,
  lesson_title text,
  lesson_position integer,
  duration_minutes integer,
  is_free_preview boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.title, m.position, l.id, l.title, l.position, l.duration_minutes, l.is_free_preview
  from public.modules m
  left join public.lessons l on l.module_id = m.id
  where m.course_id = p_course_id
    and public.is_course_visible(p_course_id)
  order by m.position, l.position;
$$;

-- Resumen de cursos con nº de módulos y lecciones (course_#modules)
create view public.course_overview
with (security_invoker = on) as
select
  c.*,
  (select count(*) from public.modules m where m.course_id = c.id)::int as module_count,
  (select count(*) from public.lessons l join public.modules m on m.id = l.module_id
     where m.course_id = c.id)::int as lesson_count
from public.courses c;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;

-- profiles: lectura pública (nombre y avatar del profesor en el catálogo),
-- cada usuario edita solo su nombre y avatar (no su rol).
create policy "Perfiles visibles para todos"
  on public.profiles for select to anon, authenticated using (true);

create policy "Cada usuario edita su perfil"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke update on public.profiles from anon, authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

-- courses
create policy "Cursos publicados visibles; el profesor ve los suyos"
  on public.courses for select to anon, authenticated
  using (is_published or teacher_id = (select auth.uid()));

create policy "Profesores crean sus cursos"
  on public.courses for insert to authenticated
  with check (teacher_id = (select auth.uid()) and (select public.is_teacher()));

create policy "Profesores editan sus cursos"
  on public.courses for update to authenticated
  using (teacher_id = (select auth.uid()))
  with check (teacher_id = (select auth.uid()));

create policy "Profesores borran sus cursos"
  on public.courses for delete to authenticated
  using (teacher_id = (select auth.uid()));

-- modules
create policy "Módulos visibles si el curso es visible"
  on public.modules for select to anon, authenticated
  using (public.is_course_visible(course_id));

create policy "El profesor gestiona los módulos de su curso"
  on public.modules for all to authenticated
  using (public.is_course_teacher(course_id))
  with check (public.is_course_teacher(course_id));

-- lessons: contenido completo solo para inscritos, vista previa gratuita o profesor
create policy "Lecciones visibles para inscritos, preview o profesor"
  on public.lessons for select to anon, authenticated
  using (
    public.is_course_teacher(public.module_course_id(module_id))
    or (
      public.is_course_visible(public.module_course_id(module_id))
      and (is_free_preview or public.is_enrolled(public.module_course_id(module_id)))
    )
  );

create policy "El profesor gestiona las lecciones de su curso"
  on public.lessons for all to authenticated
  using (public.is_course_teacher(public.module_course_id(module_id)))
  with check (public.is_course_teacher(public.module_course_id(module_id)));

-- enrollments
create policy "El alumno ve sus inscripciones; el profesor las de su curso"
  on public.enrollments for select to authenticated
  using (student_id = (select auth.uid()) or public.is_course_teacher(course_id));

-- Por ahora solo cursos gratuitos se pueden inscribir directamente.
-- Los de pago se inscribirán desde el servidor tras el pago (fase Stripe).
create policy "El alumno se inscribe en cursos gratuitos publicados"
  on public.enrollments for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and exists (
      select 1 from public.courses c
      where c.id = course_id
        and c.is_published
        and coalesce(c.offer_price, c.price) = 0
    )
  );

create policy "El alumno actualiza su inscripción"
  on public.enrollments for update to authenticated
  using (student_id = (select auth.uid()))
  with check (student_id = (select auth.uid()));

revoke update on public.enrollments from anon, authenticated;
grant update (completed_at) on public.enrollments to authenticated;

-- lesson_progress
create policy "El alumno ve su progreso"
  on public.lesson_progress for select to authenticated
  using (student_id = (select auth.uid()));

create policy "El alumno marca lecciones de cursos en los que está inscrito"
  on public.lesson_progress for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and public.is_enrolled(public.lesson_course_id(lesson_id))
  );

create policy "El alumno borra su progreso"
  on public.lesson_progress for delete to authenticated
  using (student_id = (select auth.uid()));

-- Las funciones auxiliares no deben llamarse directamente desde la API salvo el temario
revoke execute on function public.handle_new_user() from anon, authenticated, public;

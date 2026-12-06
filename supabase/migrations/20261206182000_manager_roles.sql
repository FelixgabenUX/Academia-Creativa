-- Roles según la propuesta comercial:
--   student          alumno
--   content_manager  gestor de contenidos: crea, edita y publica cursos, módulos y lecciones
--   student_manager  gestor de alumnos: ve el listado de alumnos y gestiona sus accesos
--   super_manager    super gestor (Dirección): todo lo anterior, edita precios y asigna roles
-- teacher_id en courses queda como dato informativo (quién imparte el curso), sin permisos.

-- 1. Quitar políticas y funciones del modelo anterior (alumno/profesor)
drop policy "Perfiles visibles para todos" on public.profiles;
drop policy "Cada usuario edita su perfil" on public.profiles;
drop policy "Cursos publicados visibles; el profesor ve los suyos" on public.courses;
drop policy "Profesores crean sus cursos" on public.courses;
drop policy "Profesores editan sus cursos" on public.courses;
drop policy "Profesores borran sus cursos" on public.courses;
drop policy "Módulos visibles si el curso es visible" on public.modules;
drop policy "El profesor gestiona los módulos de su curso" on public.modules;
drop policy "Lecciones visibles para inscritos, preview o profesor" on public.lessons;
drop policy "El profesor gestiona las lecciones de su curso" on public.lessons;
drop policy "El alumno ve sus inscripciones; el profesor las de su curso" on public.enrollments;
drop policy "El alumno se inscribe en cursos gratuitos publicados" on public.enrollments;
drop policy "El alumno actualiza su inscripción" on public.enrollments;
drop policy "El alumno ve su progreso" on public.lesson_progress;
drop policy "El alumno marca lecciones de cursos en los que está inscrito" on public.lesson_progress;
drop policy "El alumno borra su progreso" on public.lesson_progress;

drop function private.is_teacher();
drop function private.is_course_teacher(uuid);

-- 2. Nuevos roles
alter table public.profiles drop constraint profiles_role_check;
update public.profiles set role = 'student' where role not in ('student');
alter table public.profiles add constraint profiles_role_check
  check (role in ('student', 'content_manager', 'student_manager', 'super_manager'));
comment on table public.profiles is
  'Datos de cada usuario. role: student | content_manager | student_manager | super_manager.';

-- 3. Funciones auxiliares
create function private.user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

create function private.is_content_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.user_role() in ('content_manager', 'super_manager'), false);
$$;

create function private.is_student_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.user_role() in ('student_manager', 'super_manager'), false);
$$;

create function private.is_super_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.user_role() = 'super_manager', false);
$$;

create function private.is_manager()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.user_role() <> 'student', false);
$$;

-- Un curso es visible si está publicado o si quien consulta es gestor de contenidos
create or replace function private.is_course_visible(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c
    where c.id = p_course_id
      and (c.is_published or private.is_content_manager())
  );
$$;

-- Perfil público: el de quien imparte un curso publicado (nombre y avatar en la ficha)
create function private.is_public_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c
    where c.teacher_id = p_profile_id and c.is_published
  );
$$;

-- 4. Solo el super gestor fija o cambia precios
create function private.guard_course_prices()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Sin usuario (SQL del panel de Supabase o service role) no se restringe
  if (select auth.uid()) is null or private.is_super_manager() then
    return new;
  end if;
  if tg_op = 'INSERT' and (new.price <> 0 or new.offer_price is not null) then
    raise exception 'Solo el super gestor puede fijar precios' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.price is distinct from old.price
      or new.offer_price is distinct from old.offer_price) then
    raise exception 'Solo el super gestor puede cambiar precios' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger courses_guard_prices
  before insert or update on public.courses
  for each row execute function private.guard_course_prices();

-- 5. Solo el super gestor cambia roles
create function private.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and not private.is_super_manager() then
    raise exception 'Solo el super gestor puede cambiar roles' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role
  before update on public.profiles
  for each row execute function private.guard_profile_role();

grant update (role) on public.profiles to authenticated;

-- 6. Políticas
-- profiles
create policy "Perfil propio, de gestores o de quien imparte un curso publicado"
  on public.profiles for select to anon, authenticated
  using (
    id = (select auth.uid())
    or private.is_public_profile(id)
    or private.is_manager()
  );

create policy "Cada usuario edita su perfil; gestor de alumnos y super gestor, cualquiera"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or private.is_student_manager())
  with check (id = (select auth.uid()) or private.is_student_manager());

-- courses
create policy "Cursos publicados para todos; gestores de contenidos ven todos"
  on public.courses for select to anon, authenticated
  using (is_published or private.is_content_manager());

create policy "Gestores de contenidos crean cursos"
  on public.courses for insert to authenticated
  with check (private.is_content_manager());

create policy "Gestores de contenidos editan cursos"
  on public.courses for update to authenticated
  using (private.is_content_manager())
  with check (private.is_content_manager());

create policy "Gestores de contenidos borran cursos"
  on public.courses for delete to authenticated
  using (private.is_content_manager());

-- modules
create policy "Módulos visibles si el curso es visible"
  on public.modules for select to anon, authenticated
  using (private.is_course_visible(course_id));

create policy "Gestores de contenidos gestionan módulos"
  on public.modules for all to authenticated
  using (private.is_content_manager())
  with check (private.is_content_manager());

-- lessons
create policy "Lecciones para inscritos, vista previa o gestores de contenidos"
  on public.lessons for select to anon, authenticated
  using (
    private.is_content_manager()
    or (
      private.is_course_visible(private.module_course_id(module_id))
      and (is_free_preview or private.is_enrolled(private.module_course_id(module_id)))
    )
  );

create policy "Gestores de contenidos gestionan lecciones"
  on public.lessons for all to authenticated
  using (private.is_content_manager())
  with check (private.is_content_manager());

-- enrollments
create policy "El alumno ve sus inscripciones; el gestor de alumnos, todas"
  on public.enrollments for select to authenticated
  using (student_id = (select auth.uid()) or private.is_student_manager());

-- Los cursos de pago se inscribirán desde el servidor tras el pago en Stripe.
create policy "Alumno en cursos gratuitos; gestor de alumnos en cualquiera"
  on public.enrollments for insert to authenticated
  with check (
    private.is_student_manager()
    or (
      student_id = (select auth.uid())
      and exists (
        select 1 from public.courses c
        where c.id = course_id
          and c.is_published
          and coalesce(c.offer_price, c.price) = 0
      )
    )
  );

create policy "El alumno marca su curso como terminado; el gestor de alumnos, cualquiera"
  on public.enrollments for update to authenticated
  using (student_id = (select auth.uid()) or private.is_student_manager())
  with check (student_id = (select auth.uid()) or private.is_student_manager());

create policy "El gestor de alumnos retira accesos"
  on public.enrollments for delete to authenticated
  using (private.is_student_manager());

grant delete on public.enrollments to authenticated;

-- lesson_progress
create policy "El alumno ve su progreso; el gestor de alumnos, el de todos"
  on public.lesson_progress for select to authenticated
  using (student_id = (select auth.uid()) or private.is_student_manager());

create policy "El alumno marca lecciones de cursos en los que está inscrito"
  on public.lesson_progress for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and private.is_enrolled(private.lesson_course_id(lesson_id))
  );

create policy "El alumno borra su progreso"
  on public.lesson_progress for delete to authenticated
  using (student_id = (select auth.uid()));

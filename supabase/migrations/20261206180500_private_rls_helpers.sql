-- Mueve las funciones auxiliares de RLS a un esquema no expuesto por la API
-- (aviso del linter de Supabase: SECURITY DEFINER ejecutable vía /rpc).
create schema if not exists private;
grant usage on schema private to anon, authenticated;

alter function public.is_course_teacher(uuid) set schema private;
alter function public.is_enrolled(uuid) set schema private;
alter function public.is_course_visible(uuid) set schema private;
alter function public.module_course_id(uuid) set schema private;
alter function public.lesson_course_id(uuid) set schema private;
alter function public.is_teacher() set schema private;

-- El temario sigue siendo público a propósito (solo títulos, sin contenido).
create or replace function public.get_course_outline(p_course_id uuid)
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
    and private.is_course_visible(p_course_id)
  order by m.position, l.position;
$$;

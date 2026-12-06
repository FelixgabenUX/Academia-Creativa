-- course_overview usa security_invoker, así que las lecciones ocultas por RLS
-- no se contaban. Contamos con una función auxiliar que ve el total.
create function private.course_lesson_count(p_course_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.lessons l
  join public.modules m on m.id = l.module_id
  where m.course_id = p_course_id;
$$;

create or replace view public.course_overview
with (security_invoker = on) as
select
  c.*,
  (select count(*) from public.modules m where m.course_id = c.id)::int as module_count,
  private.course_lesson_count(c.id) as lesson_count
from public.courses c;

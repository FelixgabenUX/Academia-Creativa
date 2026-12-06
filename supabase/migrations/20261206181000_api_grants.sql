-- Este proyecto no concede privilegios por defecto a anon/authenticated
-- en tablas nuevas, así que los damos explícitamente (RLS sigue filtrando filas).
revoke truncate, references, trigger on
  public.profiles, public.courses, public.modules, public.lessons,
  public.enrollments, public.lesson_progress, public.course_overview
from anon, authenticated;

grant select on public.profiles, public.courses, public.modules, public.lessons, public.course_overview
  to anon, authenticated;

grant insert, update, delete on public.courses, public.modules, public.lessons to authenticated;
grant select, insert on public.enrollments to authenticated;
grant select, insert, delete on public.lesson_progress to authenticated;
-- update de profiles (full_name, avatar_url) y de enrollments (completed_at)
-- ya se concede por columnas en la migración inicial.

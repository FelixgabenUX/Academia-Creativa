# Academia Creativa

LMS de cursos online de diseño digital. Proyecto del curso NCH AI Builder.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind CSS 4) + Supabase (Postgres, Auth, RLS). Despliegue en Vercel.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # y pega tu publishable key de Supabase
npm run dev
```

Abre http://localhost:3000.

### Variables de entorno

| Variable | Dónde se obtiene |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys (`sb_publishable_...`) |

En Vercel, añade las mismas dos variables en *Settings > Environment Variables*.

### Login por email (magic link)

En Supabase > Authentication > URL Configuration:

- **Site URL:** la URL de producción (p. ej. `https://academia-creativa.vercel.app`).
- **Redirect URLs:** añade `http://localhost:3000/**` y `https://*.vercel.app/**`.

## Rutas

| Ruta | Qué muestra |
| --- | --- |
| `/` | Catálogo de cursos publicados |
| `/cursos/[slug]` | Ficha del curso, temario e inscripción |
| `/cursos/[slug]/lecciones/[lessonId]` | Lección (vídeo + contenido) y marcar como completada |
| `/login` | Acceso con enlace mágico por email |
| `/mi-aprendizaje` | Cursos del alumno y su progreso (requiere sesión) |

## Modelo de datos

Basado en el doc de Notion *Organización de BBDD para Academia Creativa*.

| Tabla | Columnas principales | Origen en Notion |
| --- | --- | --- |
| `profiles` | `id` (= usuario de Auth), `full_name`, `avatar_url`, `role` (student/teacher/admin) | nuevo |
| `courses` | `teacher_id`, `slug`, `title`, `type`, `description`, `image_url`, `price`, `offer_price`, `duration_minutes`, `video_duration_minutes`, `is_published` | Course |
| `modules` | `course_id`, `title`, `position` | Module |
| `lessons` | `module_id`, `title`, `content`, `video_url`, `position`, `duration_minutes`, `is_free_preview` | nuevo |
| `enrollments` | `student_id`, `course_id`, `registered_at`, `completed_at` | `course_registration_date`, `course_done` |
| `lesson_progress` | `student_id`, `lesson_id`, `completed_at` | nuevo |

- `course_overview` (vista): cursos con `module_count` (`course_#modules`) y `lesson_count` calculados.
- `get_course_outline(course_id)` (RPC): temario público (solo títulos) de un curso.

### Seguridad (RLS)

- Catálogo, módulos y perfiles: lectura pública de cursos publicados.
- Lecciones: contenido visible solo para alumnos inscritos, lecciones de vista previa o el profesor del curso.
- Inscripciones y progreso: cada alumno solo ve y modifica los suyos.
- Los alumnos solo pueden inscribirse solos en cursos **gratuitos**; los de pago quedan para la fase de pagos (Stripe).
- Solo usuarios con `role = 'teacher'` crean cursos. El rol no se puede cambiar desde la app; se asigna en Supabase:

```sql
update public.profiles set role = 'teacher' where id = '<uuid del usuario>';
```

Las migraciones están en `supabase/migrations/` y ya están aplicadas en el proyecto `Academia_Creativa`.

### Tipos de TypeScript

```bash
npx supabase gen types typescript --project-id zrehzgvrorcypcmlvvyi > src/lib/database.types.ts
```

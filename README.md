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

### Cuentas (email y contraseña)

Registro con formulario (`/registro`), acceso con email y contraseña (`/login`) y restablecer contraseña (`/recuperar` → enlace por email → `/nueva-contrasena`).

En Supabase > Authentication:

- **URL Configuration > Site URL:** la URL de producción (p. ej. `https://academia-creativa.vercel.app`).
- **URL Configuration > Redirect URLs:** añade `http://localhost:3000/**` y `https://*.vercel.app/**` (los enlaces de confirmación y de restablecer contraseña vuelven a `/auth/callback`).
- **Sign In / Providers > Email:** "Confirm email" activado si quieres que el alumno confirme su email antes de entrar.

## Rutas

| Ruta | Qué muestra |
| --- | --- |
| `/` | Catálogo de cursos publicados |
| `/cursos/[slug]` | Ficha del curso, temario e inscripción |
| `/cursos/[slug]/lecciones/[lessonId]` | Lección (vídeo + contenido) y marcar como completada |
| `/registro` | Formulario de registro de alumnos |
| `/login` | Acceso con email y contraseña |
| `/recuperar`, `/nueva-contrasena` | Restablecer contraseña |
| `/mi-aprendizaje` | Cursos del alumno y su progreso (requiere sesión) |

## Modelo de datos

Basado en el doc de Notion *Organización de BBDD para Academia Creativa*.

| Tabla | Columnas principales | Origen en Notion |
| --- | --- | --- |
| `profiles` | `id` (= usuario de Auth), `full_name`, `avatar_url`, `role` | nuevo |
| `courses` | `teacher_id`, `slug`, `title`, `type`, `description`, `image_url`, `price`, `offer_price`, `duration_minutes`, `video_duration_minutes`, `is_published` | Course |
| `modules` | `course_id`, `title`, `position` | Module |
| `lessons` | `module_id`, `title`, `content`, `video_url`, `position`, `duration_minutes`, `is_free_preview` | nuevo |
| `enrollments` | `student_id`, `course_id`, `registered_at`, `completed_at` | `course_registration_date`, `course_done` |
| `lesson_progress` | `student_id`, `lesson_id`, `completed_at` | nuevo |

- `course_overview` (vista): cursos con `module_count` (`course_#modules`) y `lesson_count` calculados.
- `get_course_outline(course_id)` (RPC): temario público (solo títulos) de un curso.

### Roles y seguridad (RLS)

Roles de la propuesta comercial (`profiles.role`):

| Rol | Valor | Puede |
| --- | --- | --- |
| Alumno | `student` | Ver sus cursos y lecciones, marcar progreso, inscribirse en cursos gratuitos |
| Gestor de contenidos | `content_manager` | Crear, editar y publicar cursos, módulos y lecciones (sin tocar precios) |
| Gestor de alumnos | `student_manager` | Ver alumnos, sus inscripciones y progreso; dar y quitar accesos |
| Super gestor (Dirección) | `super_manager` | Todo lo anterior, editar precios y asignar roles |

- Visitantes: ven cursos publicados, su temario y las lecciones de vista previa.
- Solo el super gestor fija o cambia `price` y `offer_price`, y solo él cambia el rol de un usuario (lo garantizan triggers en la base de datos).
- `teacher_id` en `courses` es informativo (quién imparte el curso) y no da permisos.
- Los cursos de pago se asignarán tras el pago en Stripe (fase de pagos).

Para nombrar al primer super gestor, en el SQL Editor de Supabase:

```sql
update public.profiles set role = 'super_manager'
where id = (select id from auth.users where email = 'tu@email.com');
```

Las migraciones están en `supabase/migrations/` y ya están aplicadas en el proyecto `Academia_Creativa`.

### Tipos de TypeScript

```bash
npx supabase gen types typescript --project-id zrehzgvrorcypcmlvvyi > src/lib/database.types.ts
```

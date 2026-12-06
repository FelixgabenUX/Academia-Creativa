import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient, getUserId } from "@/lib/supabase/server";
import { enrollInCourse } from "@/app/actions";
import { formatMinutes, formatPrice } from "@/lib/format";

type OutlineRow = {
  module_id: string;
  module_title: string;
  lesson_id: string | null;
  lesson_title: string | null;
  duration_minutes: number | null;
  is_free_preview: boolean | null;
};

export default async function CoursePage({ params, searchParams }: PageProps<"/cursos/[slug]">) {
  const { slug } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();
  const userId = await getUserId();

  const { data: course } = await supabase
    .from("course_overview")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  if (!course?.id) notFound();

  const [{ data: teacher }, { data: outline }, { data: enrollment }] = await Promise.all([
    course.teacher_id
      ? supabase.from("profiles").select("full_name").eq("id", course.teacher_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.rpc("get_course_outline", { p_course_id: course.id }),
    userId
      ? supabase
          .from("enrollments")
          .select("id")
          .eq("course_id", course.id)
          .eq("student_id", userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const modules = new Map<string, { title: string; lessons: OutlineRow[] }>();
  for (const row of (outline ?? []) as OutlineRow[]) {
    if (!modules.has(row.module_id)) modules.set(row.module_id, { title: row.module_title, lessons: [] });
    if (row.lesson_id) modules.get(row.module_id)!.lessons.push(row);
  }

  const isFree = (course.offer_price ?? course.price ?? 0) === 0;
  const isEnrolled = Boolean(enrollment);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
      <div className="space-y-8">
        <header className="space-y-3">
          {course.type && (
            <span className="text-xs font-medium uppercase tracking-wide text-foreground/60">
              {course.type}
            </span>
          )}
          <h1 className="text-3xl font-semibold tracking-tight">{course.title}</h1>
          {teacher?.full_name && <p className="text-foreground/70">Con {teacher.full_name}</p>}
          {course.description && <p className="text-lg text-foreground/80">{course.description}</p>}
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Temario</h2>
          {modules.size === 0 && <p className="text-foreground/60">El temario estará disponible pronto.</p>}
          <ol className="space-y-4">
            {[...modules.entries()].map(([id, mod], i) => (
              <li key={id} className="rounded-xl border border-black/10">
                <h3 className="border-b border-black/10 px-4 py-3 font-medium">
                  Módulo {i + 1}: {mod.title}
                </h3>
                <ul className="divide-y divide-black/5">
                  {mod.lessons.map((lesson) => {
                    const canOpen = isEnrolled || lesson.is_free_preview;
                    return (
                      <li key={lesson.lesson_id} className="flex items-center justify-between px-4 py-2 text-sm">
                        {canOpen ? (
                          <Link href={`/cursos/${slug}/lecciones/${lesson.lesson_id}`} className="hover:underline">
                            {lesson.lesson_title}
                          </Link>
                        ) : (
                          <span className="text-foreground/70">{lesson.lesson_title}</span>
                        )}
                        <span className="text-foreground/50">
                          {lesson.is_free_preview && !isEnrolled ? "Vista previa" : formatMinutes(lesson.duration_minutes)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <aside className="h-fit space-y-4 rounded-xl border border-black/10 p-6">
        <div className="text-2xl font-semibold">
          {formatPrice(course.price, course.offer_price)}
          {course.offer_price != null && course.price != null && course.offer_price < course.price && (
            <span className="ml-2 text-base font-normal text-foreground/50 line-through">
              {formatPrice(course.price, null)}
            </span>
          )}
        </div>
        <ul className="space-y-1 text-sm text-foreground/70">
          <li>{course.module_count} módulos · {course.lesson_count} lecciones</li>
          {formatMinutes(course.duration_minutes) && <li>Duración: {formatMinutes(course.duration_minutes)}</li>}
          {formatMinutes(course.video_duration_minutes) && (
            <li>Vídeo: {formatMinutes(course.video_duration_minutes)}</li>
          )}
        </ul>
        {isEnrolled ? (
          <Link
            href="/mi-aprendizaje"
            className="block rounded-full bg-foreground px-4 py-2 text-center text-background"
          >
            Ya estás inscrito
          </Link>
        ) : isFree ? (
          <form action={enrollInCourse}>
            <input type="hidden" name="courseId" value={course.id} />
            <input type="hidden" name="slug" value={slug} />
            <button className="w-full rounded-full bg-foreground px-4 py-2 text-background hover:opacity-90">
              Inscribirme gratis
            </button>
          </form>
        ) : (
          <button disabled className="w-full rounded-full bg-black/10 px-4 py-2 text-foreground/60">
            Pago disponible próximamente
          </button>
        )}
        {typeof error === "string" && <p className="text-sm text-red-600">{error}</p>}
      </aside>
    </div>
  );
}

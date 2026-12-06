import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getUserId } from "@/lib/supabase/server";

export default async function MyLearningPage({ searchParams }: PageProps<"/mi-aprendizaje">) {
  const { password } = await searchParams;
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/mi-aprendizaje");

  const supabase = await createClient();
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("id, registered_at, completed_at, course:courses(id, slug, title, modules(lessons(id)))")
    .eq("student_id", userId)
    .order("registered_at", { ascending: false });

  const { data: progress } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("student_id", userId);
  const doneIds = new Set(progress?.map((p) => p.lesson_id));

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">Mi aprendizaje</h1>
      {password === "updated" && (
        <p className="rounded-lg bg-green-50 p-4 text-green-800">Tu contraseña se ha actualizado.</p>
      )}
      {!enrollments?.length && (
        <p className="text-foreground/70">
          Aún no estás inscrito en ningún curso. <Link href="/" className="underline">Explora el catálogo</Link>.
        </p>
      )}
      <ul className="space-y-4">
        {enrollments?.map((enrollment) => {
          const course = enrollment.course;
          if (!course) return null;
          const lessonIds = course.modules.flatMap((m) => m.lessons.map((l) => l.id));
          const done = lessonIds.filter((id) => doneIds.has(id)).length;
          const pct = lessonIds.length ? Math.round((done / lessonIds.length) * 100) : 0;
          return (
            <li key={enrollment.id} className="rounded-xl border border-black/10 p-4">
              <div className="flex items-center justify-between">
                <Link href={`/cursos/${course.slug}`} className="font-medium hover:underline">
                  {course.title}
                </Link>
                <span className="text-sm text-foreground/60">
                  {enrollment.completed_at ? "Terminado" : `${pct}%`}
                </span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-black/10">
                <div className="h-2 rounded-full bg-foreground" style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

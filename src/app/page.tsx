import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatMinutes, formatPrice } from "@/lib/format";

export default async function CatalogPage() {
  const supabase = await createClient();
  const { data: courses, error } = await supabase
    .from("course_overview")
    .select("id, slug, title, type, description, image_url, price, offer_price, duration_minutes, module_count")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight">Aprende diseño digital</h1>
        <p className="max-w-2xl text-lg text-foreground/70">
          Cursos prácticos de UX, UI y diseño visual impartidos por profesionales.
        </p>
      </section>

      {error && <p className="text-red-600">No se pudieron cargar los cursos.</p>}

      {courses && courses.length === 0 && (
        <p className="rounded-lg border border-dashed border-black/20 p-8 text-center text-foreground/60">
          Todavía no hay cursos publicados.
        </p>
      )}

      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {courses?.map((course) => (
          <li key={course.id}>
            <Link
              href={`/cursos/${course.slug}`}
              className="group block overflow-hidden rounded-xl border border-black/10 transition hover:shadow-md"
            >
              <div className="aspect-video bg-black/5">
                {course.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={course.image_url} alt="" className="h-full w-full object-cover" />
                )}
              </div>
              <div className="space-y-2 p-4">
                {course.type && (
                  <span className="text-xs font-medium uppercase tracking-wide text-foreground/60">
                    {course.type}
                  </span>
                )}
                <h2 className="font-semibold group-hover:underline">{course.title}</h2>
                <div className="flex items-center justify-between text-sm text-foreground/70">
                  <span>
                    {course.module_count} módulos
                    {formatMinutes(course.duration_minutes) && ` · ${formatMinutes(course.duration_minutes)}`}
                  </span>
                  <span className="font-medium text-foreground">
                    {formatPrice(course.price, course.offer_price)}
                  </span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

import Link from "next/link";
import { createClient, getUserId } from "@/lib/supabase/server";
import { toggleLessonComplete } from "@/app/actions";

function toEmbedUrl(url: string) {
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
  return null;
}

export default async function LessonPage({ params }: PageProps<"/cursos/[slug]/lecciones/[lessonId]">) {
  const { slug, lessonId } = await params;
  const supabase = await createClient();
  const userId = await getUserId();

  // RLS solo devuelve la lección si el alumno está inscrito, es vista previa o es el profesor.
  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, title, content, video_url")
    .eq("id", lessonId)
    .maybeSingle();

  if (!lesson) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <h1 className="text-2xl font-semibold">Lección bloqueada</h1>
        <p className="text-foreground/70">Inscríbete en el curso para acceder a esta lección.</p>
        <Link href={`/cursos/${slug}`} className="inline-block underline">
          Volver al curso
        </Link>
      </div>
    );
  }

  const { data: progress } = userId
    ? await supabase
        .from("lesson_progress")
        .select("lesson_id")
        .eq("lesson_id", lesson.id)
        .eq("student_id", userId)
        .maybeSingle()
    : { data: null };
  const done = Boolean(progress);
  const embed = lesson.video_url ? toEmbedUrl(lesson.video_url) : null;

  return (
    <article className="space-y-6">
      <Link href={`/cursos/${slug}`} className="text-sm text-foreground/60 hover:underline">
        ← Volver al curso
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">{lesson.title}</h1>

      {lesson.video_url && (
        <div className="aspect-video overflow-hidden rounded-xl bg-black">
          {embed ? (
            <iframe src={embed} className="h-full w-full" allowFullScreen title={lesson.title} />
          ) : (
            <video src={lesson.video_url} controls className="h-full w-full" />
          )}
        </div>
      )}

      {lesson.content && <div className="whitespace-pre-line leading-relaxed">{lesson.content}</div>}

      {userId && (
        <form action={toggleLessonComplete}>
          <input type="hidden" name="lessonId" value={lesson.id} />
          <input type="hidden" name="done" value={String(done)} />
          <input type="hidden" name="path" value={`/cursos/${slug}/lecciones/${lesson.id}`} />
          <button
            className={`rounded-full px-4 py-2 ${done ? "border border-black/20" : "bg-foreground text-background"}`}
          >
            {done ? "✓ Completada (desmarcar)" : "Marcar como completada"}
          </button>
        </form>
      )}
    </article>
  );
}

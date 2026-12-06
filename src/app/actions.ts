"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";

function safeNext(next: FormDataEntryValue | null) {
  const value = typeof next === "string" ? next : "/";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

export async function signInWithEmail(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const next = safeNext(formData.get("next"));
  if (!email) redirect(`/login?error=${encodeURIComponent("Escribe tu email")}`);

  const origin = (await headers()).get("origin") ?? "http://localhost:3000";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });

  if (error) redirect(`/login?error=${encodeURIComponent(error.message)}`);
  redirect("/login?sent=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function enrollInCourse(formData: FormData) {
  const courseId = String(formData.get("courseId"));
  const slug = String(formData.get("slug"));
  const userId = await getUserId();
  if (!userId) redirect(`/login?next=/cursos/${slug}`);

  const supabase = await createClient();
  const { error } = await supabase
    .from("enrollments")
    .insert({ course_id: courseId, student_id: userId });

  // 23505 = ya inscrito; cualquier otro error (p. ej. curso de pago) lo mostramos.
  if (error && error.code !== "23505") {
    redirect(`/cursos/${slug}?error=${encodeURIComponent("No se pudo completar la inscripción")}`);
  }
  revalidatePath(`/cursos/${slug}`);
  revalidatePath("/mi-aprendizaje");
}

export async function toggleLessonComplete(formData: FormData) {
  const lessonId = String(formData.get("lessonId"));
  const done = formData.get("done") === "true";
  const path = String(formData.get("path"));
  const userId = await getUserId();
  if (!userId) redirect("/login");

  const supabase = await createClient();
  if (done) {
    await supabase.from("lesson_progress").delete().eq("lesson_id", lessonId).eq("student_id", userId);
  } else {
    await supabase.from("lesson_progress").insert({ lesson_id: lessonId, student_id: userId });
  }
  revalidatePath(path);
  revalidatePath("/mi-aprendizaje");
}

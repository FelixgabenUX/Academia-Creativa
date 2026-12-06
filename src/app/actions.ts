"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getUserId } from "@/lib/supabase/server";

function safeNext(next: FormDataEntryValue | null) {
  const value = typeof next === "string" ? next : "/";
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

async function getOrigin() {
  return (await headers()).get("origin") ?? "http://localhost:3000";
}

function backTo(path: string, params: Record<string, string>) {
  return `${path}?${new URLSearchParams(params).toString()}`;
}

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    redirect(backTo("/login", { error: "Email o contraseña incorrectos", next }));
  }
  redirect(next === "/" ? "/mi-aprendizaje" : next);
}

export async function signUp(formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (password.length < 8) {
    redirect(backTo("/registro", { error: "La contraseña debe tener al menos 8 caracteres", next }));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: `${await getOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) redirect(backTo("/registro", { error: error.message, next }));

  // Si la confirmación de email está activada no hay sesión todavía.
  if (!data.session) redirect("/registro?sent=1");
  redirect(next === "/" ? "/mi-aprendizaje" : next);
}

export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await getOrigin()}/auth/callback?next=/nueva-contrasena`,
  });
  // Misma respuesta exista o no la cuenta, para no revelar qué emails están registrados.
  redirect("/recuperar?sent=1");
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) {
    redirect(backTo("/nueva-contrasena", { error: "La contraseña debe tener al menos 8 caracteres" }));
  }
  if (password !== confirm) {
    redirect(backTo("/nueva-contrasena", { error: "Las contraseñas no coinciden" }));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect(backTo("/nueva-contrasena", { error: error.message }));
  redirect("/mi-aprendizaje?password=updated");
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

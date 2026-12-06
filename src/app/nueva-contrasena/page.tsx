import { redirect } from "next/navigation";
import { updatePassword } from "@/app/actions";
import { getUserId } from "@/lib/supabase/server";
import { AuthCard, Field, FormError, SubmitButton } from "@/components/auth-form";

export default async function NewPasswordPage({ searchParams }: PageProps<"/nueva-contrasena">) {
  // Se llega aquí desde el enlace del email, que ya ha iniciado sesión.
  if (!(await getUserId())) redirect("/recuperar");
  const { error } = await searchParams;

  return (
    <AuthCard title="Nueva contraseña">
      <form action={updatePassword} className="space-y-4">
        <Field label="Nueva contraseña" type="password" name="password" required minLength={8} autoComplete="new-password" />
        <Field label="Repite la contraseña" type="password" name="confirm" required minLength={8} autoComplete="new-password" />
        <SubmitButton>Guardar contraseña</SubmitButton>
        <FormError error={error} />
      </form>
    </AuthCard>
  );
}

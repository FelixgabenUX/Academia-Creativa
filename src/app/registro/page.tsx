import { signUp } from "@/app/actions";
import { AuthCard, AuthLink, Field, FormError, Notice, SubmitButton } from "@/components/auth-form";

export default async function RegisterPage({ searchParams }: PageProps<"/registro">) {
  const { error, sent, next } = await searchParams;

  if (sent) {
    return (
      <AuthCard title="Revisa tu email">
        <Notice>Te hemos enviado un enlace para confirmar tu cuenta.</Notice>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Crear cuenta">
      <form action={signUp} className="space-y-4">
        <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
        <Field label="Nombre y apellidos" name="full_name" required autoComplete="name" />
        <Field label="Email" type="email" name="email" required autoComplete="email" />
        <Field
          label="Contraseña (mínimo 8 caracteres)"
          type="password"
          name="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <SubmitButton>Crear cuenta</SubmitButton>
        <FormError error={error} />
      </form>
      <p className="text-sm text-foreground/70">
        ¿Ya tienes cuenta? <AuthLink href="/login">Entra</AuthLink>
      </p>
    </AuthCard>
  );
}

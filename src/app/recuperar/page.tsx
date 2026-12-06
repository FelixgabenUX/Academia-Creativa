import { requestPasswordReset } from "@/app/actions";
import { AuthCard, AuthLink, Field, Notice, SubmitButton } from "@/components/auth-form";

export default async function ForgotPasswordPage({ searchParams }: PageProps<"/recuperar">) {
  const { sent } = await searchParams;

  return (
    <AuthCard title="Restablecer contraseña">
      {sent ? (
        <Notice>Si existe una cuenta con ese email, recibirás un enlace para crear una contraseña nueva.</Notice>
      ) : (
        <form action={requestPasswordReset} className="space-y-4">
          <Field label="Email" type="email" name="email" required autoComplete="email" />
          <SubmitButton>Enviarme el enlace</SubmitButton>
        </form>
      )}
      <p className="text-sm text-foreground/70">
        <AuthLink href="/login">Volver a entrar</AuthLink>
      </p>
    </AuthCard>
  );
}

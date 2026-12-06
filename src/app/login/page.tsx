import { signIn } from "@/app/actions";
import { AuthCard, AuthLink, Field, FormError, SubmitButton } from "@/components/auth-form";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  const nextPath = typeof next === "string" ? next : "/";

  return (
    <AuthCard title="Entrar">
      <form action={signIn} className="space-y-4">
        <input type="hidden" name="next" value={nextPath} />
        <Field label="Email" type="email" name="email" required autoComplete="email" />
        <Field label="Contraseña" type="password" name="password" required autoComplete="current-password" />
        <SubmitButton>Entrar</SubmitButton>
        <FormError error={error} />
      </form>
      <div className="space-y-2 text-sm text-foreground/70">
        <p>
          <AuthLink href="/recuperar">¿Has olvidado tu contraseña?</AuthLink>
        </p>
        <p>
          ¿No tienes cuenta?{" "}
          <AuthLink href={`/registro?next=${encodeURIComponent(nextPath)}`}>Regístrate</AuthLink>
        </p>
      </div>
    </AuthCard>
  );
}

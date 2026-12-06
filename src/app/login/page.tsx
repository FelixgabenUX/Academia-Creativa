import { signInWithEmail } from "@/app/actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, sent, next } = await searchParams;

  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">Entrar</h1>
      {sent ? (
        <p className="rounded-lg bg-green-50 p-4 text-green-800">
          Te hemos enviado un enlace de acceso. Revisa tu email.
        </p>
      ) : (
        <form action={signInWithEmail} className="space-y-4">
          <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
          <label className="block space-y-1">
            <span className="text-sm font-medium">Email</span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              className="w-full rounded-lg border border-black/20 px-3 py-2"
            />
          </label>
          <button className="w-full rounded-full bg-foreground px-4 py-2 text-background hover:opacity-90">
            Enviarme un enlace
          </button>
          {typeof error === "string" && <p className="text-sm text-red-600">{error}</p>}
        </form>
      )}
    </div>
  );
}

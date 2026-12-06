import Link from "next/link";
import { getUserId } from "@/lib/supabase/server";
import { signOut } from "@/app/actions";

export async function SiteHeader() {
  const userId = await getUserId();

  return (
    <header className="border-b border-black/10">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Academia Creativa
        </Link>
        <div className="flex items-center gap-6 text-sm">
          <Link href="/" className="hover:underline">
            Cursos
          </Link>
          {userId ? (
            <>
              <Link href="/mi-aprendizaje" className="hover:underline">
                Mi aprendizaje
              </Link>
              <form action={signOut}>
                <button className="hover:underline">Salir</button>
              </form>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-foreground px-4 py-2 text-background hover:opacity-90"
            >
              Entrar
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}

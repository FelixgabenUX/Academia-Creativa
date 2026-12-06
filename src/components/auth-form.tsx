import Link from "next/link";
import type { ReactNode } from "react";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {children}
    </div>
  );
}

export function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium">{label}</span>
      <input {...props} className="w-full rounded-lg border border-black/20 px-3 py-2" />
    </label>
  );
}

export function SubmitButton({ children }: { children: ReactNode }) {
  return (
    <button className="w-full rounded-full bg-foreground px-4 py-2 text-background hover:opacity-90">
      {children}
    </button>
  );
}

export function FormError({ error }: { error: unknown }) {
  return typeof error === "string" ? <p className="text-sm text-red-600">{error}</p> : null;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-green-50 p-4 text-green-800">{children}</p>;
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="underline">
      {children}
    </Link>
  );
}

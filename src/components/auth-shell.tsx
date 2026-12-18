import { LogoMark } from "@/components/logo";
import { card } from "@/lib/ui";
import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main id="main" className="min-h-screen bg-ivory">
      <header className="hero-shell text-ivory">
        <div className="mx-auto flex h-16 w-full max-w-lg items-center px-4">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <LogoMark className="h-8 w-8 shrink-0" tone="light" />
            <span className="truncate font-numeric text-[15px] font-semibold tracking-tight">SalesRescue.com</span>
          </Link>
        </div>
      </header>
      <div className="mx-auto w-full max-w-lg px-4 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-base leading-7 text-muted">{subtitle}</p>
        <div className={`${card} mt-6 p-5 sm:p-6`}>{children}</div>
      </div>
    </main>
  );
}

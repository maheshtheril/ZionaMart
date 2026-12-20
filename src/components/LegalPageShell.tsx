import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LEGAL_CONFIG, LEGAL_LINKS } from "@/lib/legal";
import { SiteFooter } from "./SiteFooter";

interface LegalPageShellProps {
  title: string;
  subtitle: string;
  currentPath: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  title,
  subtitle,
  currentPath,
  children,
}: LegalPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {LEGAL_CONFIG.brandName}
          </Link>
          <div className="text-right">
            <p className="text-xs font-extrabold text-slate-900">
              {LEGAL_CONFIG.legalBusinessName}
            </p>
            <p className="text-[11px] text-slate-500">
              {LEGAL_CONFIG.phoneDisplay} • {LEGAL_CONFIG.supportEmail}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <div className="mb-5 flex flex-wrap gap-2">
          {LEGAL_LINKS.map((item) => {
            const active = item.href === currentPath;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? "bg-lime-700 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
          <p className="mt-1 text-xs font-medium text-slate-400">
            Last updated: {LEGAL_CONFIG.lastUpdated} • Legal Entity:{" "}
            {LEGAL_CONFIG.legalBusinessName}
          </p>

          <div className="mt-6 space-y-6 text-sm leading-relaxed text-slate-700">
            {children}
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}

import Link from "next/link";
import { History, LogIn, LogOut, Mic } from "lucide-react";
import { getServerAuthContext } from "@/lib/supabase/server";

export function NavbarSkeleton() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold tracking-tight text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Mic className="h-4 w-4" />
          </span>
          <span className="text-lg">Lingo10</span>
        </Link>
        <nav className="flex items-center gap-2">
          <Link
            href="/practice"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Latihan
          </Link>
          <Link
            href="/history"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            Riwayat
          </Link>
        </nav>
      </div>
    </header>
  );
}

export async function Navbar() {
  const auth = await getServerAuthContext();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold tracking-tight text-slate-900"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <Mic className="h-4 w-4" />
          </span>
          <span className="text-lg">Lingo10</span>
          <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-flex">
            Beta
          </span>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/practice"
            className="inline-flex min-h-10 items-center rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
          >
            Latihan
          </Link>
          <Link
            href="/history"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-950"
          >
            <History className="h-4 w-4 hidden sm:block" />
            Riwayat
          </Link>

          {auth.user ? (
            <div className="ml-1 flex items-center gap-2">
              <span
                title={auth.user.email ?? "Pengguna"}
                className="hidden max-w-36 truncate rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 md:inline-block"
              >
                {auth.user.email}
              </span>
              <form action="/auth/signout" method="post">
                <button
                  type="submit"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Keluar</span>
                </button>
              </form>
            </div>
          ) : (
            <Link
              href="/login"
              className="ml-1 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <LogIn className="h-3.5 w-3.5" />
              Masuk
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { LoginForm } from "@/components/login-form";
import { getPublicSupabaseConfig } from "@/lib/config";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  await connection();
  const params = await searchParams;
  const { isConfigured } = getPublicSupabaseConfig();
  const nextPath = typeof params.next === "string" ? params.next : "/practice";

  return <LoginForm supabaseConfigured={isConfigured} nextPath={nextPath} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 sm:py-16">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950">
          Masuk ke Lingo10
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Gunakan akun email & kata sandi untuk memakai jatah simulasi AI harian dan menyimpan
          riwayat latihanmu.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

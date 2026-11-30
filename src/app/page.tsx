import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SCENARIOS } from "@/content/scenarios";

export default function HomePage() {
  return (
    <div className="pb-16">
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-gradient-to-b from-indigo-50/70 via-white to-slate-50">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Untuk Mahasiswa & Fresh Graduate Indonesia
            </span>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.12]">
              Latihan Interview Bahasa Inggris{" "}
              <span className="text-indigo-600">Lewat Suara</span>, Tanpa Takut Salah.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Rekam jawabanmu dalam 60 detik, cek transkripnya, dapatkan koreksi bahasa dan saran
              isi yang konkret, lalu langsung <strong>jawab ulang</strong> agar makin lancar saat
              ketemu recruiter sungguhan.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/practice/project-story"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
              >
                <Mic className="h-4 w-4" />
                Mulai Latihan Cerita Proyek
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/practice"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                Lihat Semua Skenario
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                1 Simulasi AI gratis/hari (WIB)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-indigo-600" />
                Latihan Mandiri selalu aktif
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Audio tidak disimpan di database
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Step Flow */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="max-w-xl">
          <h2 className="text-xl font-bold text-slate-950 sm:text-2xl">
            Satu Sesi Singkat, Langsung Terasa Bedanya
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Dirancang supaya bisa diselesaikan langsung dari HP maupun laptop dalam 5 menit.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: "01",
              title: "Dengar & Rekam (≤60d)",
              desc: "Putar pertanyaan interview, lalu rekam jawabanmu lewat mikrofon atau ketik jika sedang di tempat ramai.",
              icon: Mic,
            },
            {
              step: "02",
              title: "Konfirmasi Transkrip",
              desc: "Periksa dan rapikan teks transkrip sebelum dinilai supaya feedback fokus ke maksudmu sebenarnya.",
              icon: CheckCircle2,
            },
            {
              step: "03",
              title: "Baca Feedback Terarah",
              desc: "Dapat koreksi grammar singkat, saran struktur peran & hasil, pertanyaan lanjutan, dan frasa kunci.",
              icon: Sparkles,
            },
            {
              step: "04",
              title: "Jawab Ulang & Bandingkan",
              desc: "Ulangi jawabanmu hingga 3x percobaan dalam satu sesi untuk menerapkan koreksi langsung.",
              icon: RefreshCw,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Scenarios Preview */}
      <section className="mx-auto max-w-5xl px-4 pb-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-950 sm:text-2xl">
              3 Skenario Interview Paling Sering Keluar
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Mulai dari <strong>Cerita Proyek</strong> untuk simulasi AI, atau latih ketiganya
              lewat mode Latihan Mandiri.
            </p>
          </div>
          <Link
            href="/practice"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Buka Halaman Latihan
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {SCENARIOS.map((scenario) => (
            <Link
              key={scenario.id}
              href={`/practice/${scenario.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-sm"
            >
              <div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    scenario.aiEnabled
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {scenario.badgeText}
                </span>
                <h3 className="mt-3 text-base font-bold text-slate-900 group-hover:text-indigo-700">
                  {scenario.titleId}
                </h3>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  “{scenario.openingQuestion}”
                </p>
                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {scenario.shortDescriptionId}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-indigo-600">
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  ≤ {scenario.targetDurationSeconds} detik
                </span>
                <span className="inline-flex items-center gap-1">
                  Buka Skenario
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

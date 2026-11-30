import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { Navbar, NavbarSkeleton } from "@/components/navbar";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Lingo10 — Latihan Interview Bahasa Inggris Lewat Suara",
  description:
    "Aplikasi latihan interview bahasa Inggris untuk mahasiswa dan fresh graduate Indonesia. 1 simulasi AI gratis per hari + latihan mandiri kapan saja.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-slate-50 text-slate-900">
        <Suspense fallback={<NavbarSkeleton />}>
          <Navbar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200/80 bg-white py-6 text-center text-xs text-slate-500">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <p>
              <strong>Lingo10</strong> — Latihan interview bahasa Inggris untuk mahasiswa & fresh
              graduate Indonesia. Audio tidak disimpan di database aplikasi.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}

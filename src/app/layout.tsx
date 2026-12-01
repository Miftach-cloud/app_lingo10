import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
export const metadata: Metadata = {
  title: "Lingo10 — Belajar Mandarin bareng Bao",
  description: "Belajar Mandarin HSK 1 standar 3.0 dengan panduan bahasa Indonesia, 300 kosakata, latihan, dan pet yang bisa berbicara.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="id" className={jakarta.variable}><body>{children}</body></html>;
}

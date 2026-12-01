import { Suspense } from "react";
import { MandarinApp, type View } from "./mandarin-app";
export function MandarinPage({ view }: { view: View }) {
  return <Suspense fallback={<div className="loading-page"><span className="brand-symbol hanzi">语</span><h1>Lingo10 Mandarin</h1><p>Menyiapkan ruang belajarmu…</p></div>}><MandarinApp view={view} /></Suspense>;
}

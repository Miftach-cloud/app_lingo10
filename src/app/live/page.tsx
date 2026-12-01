import { Suspense } from "react";
import { LiveCompanion } from "@/components/mandarin/live-companion";

export default function LiveCallPage() {
  return (
    <Suspense
      fallback={
        <div className="loading-page">
          <span className="brand-symbol hanzi">语</span>
          <h1>Lingo10 Live</h1>
          <p>Menyiapkan ruang obrolan suara dengan Bao…</p>
        </div>
      }
    >
      <LiveCompanion />
    </Suspense>
  );
}

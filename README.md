# Lingo10

Aplikasi web latihan interview bahasa Inggris lewat suara untuk mahasiswa dan fresh graduate Indonesia.

## Fitur Utama MVP

- **1 Simulasi AI gratis per hari (WIB)** dengan hingga 3 percobaan (rekam/ketik → cek & edit transkrip → feedback terarah → jawab ulang → ringkasan).
- **Mode Latihan Mandiri** yang selalu tersedia meskipun kapasitas AI habis, AI gagal, atau pengguna belum login (pertanyaan, pemutar audio, rubrik interaktif, frasa kunci, contoh jawaban, dan rekam suara lokal).
- **3 Skenario terdefinisi** (`project-story`, `self-introduction`, `recruiter-followup`) dengan `project-story` (Cerita Proyek) aktif penuh untuk simulasi AI tahap MVP.
- **Keamanan & Kuota Server-Side**:
  - Verifikasi sesi Supabase SSR (`src/lib/supabase/server.ts`, `src/proxy.ts`) di setiap endpoint.
  - Row Level Security (RLS) pada `practice_sessions`, `practice_attempts`, dan `ai_usage`.
  - Constraint unik `(user_id, quota_date)` dan `(session_id, attempt_no)`.
  - Reservasi kapasitas AI global atomik (`pg_advisory_xact_lock`) & kunci idempotensi per percobaan dan jenis panggilan.
  - Audio tidak pernah disimpan ke database; riwayat transkrip dan feedback dapat dihapus pengguna di `/history`.

## Menjalankan Secara Lokal

```bash
npm ci
npm run dev
```

Buka `http://localhost:3000`.

## Konfigurasi Supabase & AI

1. Salin `.env.example` ke `.env.local` (file `.env.local` sudah diabaikan Git).
2. Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dari **Project Settings → API** di Supabase.
3. Aktifkan login **Email & Password** di Supabase dan buat akun pengujian di **Authentication → Users**.
4. Jalankan migration SQL di `supabase/migrations/202611300001_init_lingo10.sql` melalui Supabase SQL Editor atau Supabase CLI.
5. Gunakan `AI_MODE=mock` terlebih dahulu untuk mengetes seluruh alur tanpa panggilan API berbayar. Saat siap beralih ke AI sungguhan, ubah `AI_MODE=live`, set `AI_PROVIDER` (`openai` atau `gemini`), `AI_API_KEY`, `AI_TRANSCRIPTION_MODEL`, dan `AI_FEEDBACK_MODEL`.

## Pemeriksaan Kualitas

```bash
npx eslint .
npx tsc --noEmit
npm run build
```

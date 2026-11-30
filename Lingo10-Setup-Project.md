# Lingo10 — Setup Project

Lingo10 adalah aplikasi web untuk latihan interview bahasa Inggris lewat suara. Target awalnya mahasiswa dan fresh graduate Indonesia. MVP menyediakan satu simulasi AI gratis per hari saat kapasitas tersedia, serta latihan mandiri yang tetap bisa dipakai saat kuota habis.

## 1. Jalankan proyek lokal

Siapkan Git, npm, dan Node.js 24 LTS. Jalankan perintah berikut di PowerShell, Terminal, atau shell yang lo pakai.

```bash
node --version
npm --version
git --version

npx create-next-app@latest lingo10 --ts --tailwind --eslint --app --src-dir --use-npm --yes
cd lingo10
npm install @supabase/supabase-js @supabase/ssr zod
npm run dev
```

Buka [localhost:3000](http://localhost:3000). Simpan `package-lock.json` di Git supaya tim bisa memasang dependensi yang sama lewat `npm ci`.

## 2. Siapkan Supabase dan konfigurasi aplikasi

1. Buat proyek Supabase dan salin **Project URL** serta **publishable key** dari pengaturan proyek.
2. Aktifkan login email dan password. Buat akun pengujian di **Authentication → Users**, lalu gunakan akun itu untuk tes masuk.
3. Ikuti panduan Supabase SSR untuk membuat client browser, client server, dan `src/proxy.ts` untuk penyegaran sesi berbasis cookie. Di endpoint, verifikasi pengguna di server sebelum membaca atau menulis sesi.
4. Salin konfigurasi contoh ke `.env.local`, lalu isi nilainya. Mulai dengan mode mock supaya alur bisa dikembangkan tanpa panggilan AI.

```dotenv
# .env.example
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

AI_MODE=mock
AI_PROVIDER=
AI_API_KEY=
AI_TRANSCRIPTION_MODEL=
AI_FEEDBACK_MODEL=

APP_TIMEZONE=Asia/Jakarta
DAILY_FREE_SESSIONS_PER_USER=1
MAX_RECORDINGS_PER_SESSION=3
MAX_AUDIO_SECONDS=60
MAX_AUDIO_BYTES=4000000
GLOBAL_DAILY_AI_CALL_LIMIT=30
```

`AI_*` dan konfigurasi kuota dibaca di server. Simpan `.env.example` tanpa rahasia di Git dan pastikan `.env.local` diabaikan. Nilai global 30 adalah batas panggilan untuk beta awal. Sesuaikan setelah tahu jumlah panggilan dan biaya satu sesi. Karena batas dihitung per panggilan, 30 panggilan berarti kurang dari 30 sesi.

## 3. Susun folder

```text
lingo10/
  src/
    app/
      page.tsx
      login/page.tsx
      practice/page.tsx
      practice/[scenarioId]/page.tsx
      history/page.tsx
      api/sessions/route.ts
      api/sessions/[sessionId]/transcribe/route.ts
      api/sessions/[sessionId]/feedback/route.ts
      api/sessions/[sessionId]/complete/route.ts
    components/
      audio-recorder.tsx
      transcript-editor.tsx
      feedback-card.tsx
    content/
      scenarios.ts
    lib/
      ai/
        mock.ts
        provider.ts
      supabase/
        client.ts
        server.ts
      quota.ts
      schemas.ts
    proxy.ts
  public/audio/
  supabase/migrations/
  .env.example
```

Di `scenarios.ts`, definisikan ID, pertanyaan pembuka, contoh jawaban, dan rubrik untuk **perkenalan diri**, **cerita proyek**, dan **pertanyaan lanjutan recruiter**. Implementasikan cerita proyek dulu. Contoh prompt: *Tell me about a project you’re proud of. What was your role?*

## 4. Definisikan data dan API

| Tabel | Isi minimum |
|---|---|
| `practice_sessions` | ID, ID pengguna, ID skenario, tanggal kuota WIB, status, waktu mulai dan selesai. Tambahkan constraint unik pada `(user_id, quota_date)` untuk satu sesi per hari. |
| `practice_attempts` | ID sesi, nomor percobaan, teks jawaban, feedback, status pemrosesan, dan waktu pembuatan. Tambahkan constraint unik pada `(session_id, attempt_no)`. |
| `ai_usage` | ID percobaan, jenis panggilan, kunci idempotensi, status, durasi audio atau jumlah token bila tersedia. Gunakan data ini untuk biaya dan batas global. |

Aktifkan Row Level Security. Pengguna hanya bisa membaca sesi dan percobaan miliknya. Simpan aturan kuota dan penulisan hasil melalui endpoint server dengan operasi database yang memvalidasi pemilik sesi. Data penggunaan global hanya diakses server. Versikan perubahan skema sebagai migration SQL.

| Endpoint | Tanggung jawab |
|---|---|
| `POST /api/sessions` | Validasi skenario dan buat atau kembalikan sesi hari ini. Jika ada permintaan bersamaan, constraint unik memastikan satu sesi. |
| `POST /api/sessions/:id/transcribe` | Terima audio dan ID percobaan, validasi jenis, ukuran, durasi, dan kuota, lalu kembalikan transkrip. |
| `POST /api/sessions/:id/feedback` | Terima transkrip yang sudah dikonfirmasi atau jawaban ketik. Validasi input dan output model dengan Zod. Simpan feedback dan kembalikan hasil untuk percobaan tersebut. |
| `POST /api/sessions/:id/complete` | Selesaikan sesi dan tampilkan ringkasan dari feedback yang sudah ada. Endpoint ini bisa dipanggil ulang tanpa menambah jatah atau panggilan model. |

Gunakan bentuk feedback yang sama di mode mock dan mode AI.

```json
{
  "languageCorrection": "Use ‘I analyzed the data’ for a completed project.",
  "contentSuggestion": "Jelaskan peranmu dan hasil yang benar-benar kamu capai.",
  "followUpQuestion": "How did you measure the result?",
  "reviewPhrase": "I was responsible for..."
}
```

## 5. Bangun satu sesi dari awal sampai selesai

1. **Alur mock.** Buat layar pilih skenario, jawab, edit transkrip, baca feedback, jawab ulang, dan lihat hasil. Mode mock memakai transkrip dan feedback contoh agar seluruh alur bisa dites tanpa akun penyedia AI. Tandai output contoh di UI.
2. **Alur audio.** Rekam lewat `MediaRecorder` setelah user menekan tombol. Negosiasikan format yang didukung browser. Hentikan rekaman setelah 60 detik, lalu lepaskan mikrofon setelah rekaman selesai. Saat izin ditolak atau transkripsi gagal, izinkan user mengetik. Akses mikrofon lokal bisa diuji lewat localhost. Gunakan HTTPS untuk pengujian dari HP.
3. **Integrasi AI.** Hubungkan provider transkripsi dan model teks melalui `provider.ts`. Koreksi bahasa dan relevansi berdasarkan teks yang user konfirmasi. Jika jawaban kurang detail, ajukan pertanyaan. Prediksi skor pengucapan berada di luar cakupan MVP.
4. **Kuota dan retry.** Cek kepemilikan sesi di setiap permintaan. Gunakan tanggal WIB dari server, batasi rekaman per sesi, dan reservasi kapasitas global secara atomik sebelum memanggil provider. Gunakan kunci idempotensi per percobaan dan jenis panggilan agar kirim ulang mengembalikan hasil yang sudah ada atau status sedang diproses. Jika provider timeout dan hasilnya belum jelas, jangan otomatis mengirim panggilan kedua. Beri user pilihan lanjut mengetik atau kembali ke sesi yang sama.
5. **Latihan mandiri.** Selalu tampilkan pertanyaan, audio siap putar, rubrik, dan contoh jawaban tanpa panggilan AI. Beri tahu user sebelum mulai kalau kapasitas AI hari itu habis.
6. **Privasi.** Proses audio untuk transkripsi tanpa menyimpannya di database aplikasi. Jelaskan kepada pengguna kapan audio dikirim ke provider dan cek pengaturan retensi provider sebelum beta. Simpan transkrip dan feedback hanya untuk fitur riwayat yang bisa dihapus pengguna.

## 6. Checklist sebelum beta

- [ ] Satu simulasi cerita proyek bisa diselesaikan dari HP, termasuk jawab ulang.
- [ ] Mikrofon berfungsi di Android Chrome dan iPhone Safari, dengan jalur ketik saat gagal.
- [ ] Pengguna tidak bisa membuka sesi milik akun lain.
- [ ] Klik ganda dan refresh tidak menambah sesi atau menduplikasi panggilan AI.
- [ ] Batas waktu WIB, durasi rekaman, dan kapasitas global berlaku dari server.
- [ ] Mode mandiri tetap bisa dipakai saat AI gagal atau kapasitas habis.
- [ ] Pencatatan pemakaian mencakup transkripsi dan feedback, termasuk panggilan gagal yang mungkin tetap ditagih.
- [ ] Pemeriksaan lokal lulus dengan `npx eslint .`, `npx tsc --noEmit`, dan `npm run build`.

Untuk beta pertama, undang 15–20 orang. Ukur persentase sesi selesai, jumlah pengguna yang mencoba jawab ulang, biaya per sesi selesai, dan kualitas jawaban kedua. Buka akses lebih luas setelah lo punya angka biaya dari pemakaian nyata.

## Referensi setup

- [Instalasi Next.js](https://nextjs.org/docs/app/getting-started/installation)
- [Opsi create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app)
- [Supabase Auth untuk server-side rendering](https://supabase.com/docs/guides/auth/server-side)

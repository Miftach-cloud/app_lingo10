# Materi Mandarin Lingo10

Disiapkan 1 Desember 2026. Antarmuka dan terjemahan: bahasa Indonesia. Bahasa sasaran: Mandarin sederhana (`zh-CN`).

## Cakupan yang benar-benar disertakan

- **300 dari 300 entri** HSK 1 pada transkripsi silabus ujian HSK 3.0 terbitan 2025.
- **20 unit tematik**, setiap unit mempunyai kosakata dan dialog.
- **300 contoh kosakata orisinal**, masing-masing dengan hanzi, pinyin, dan arti Indonesia.
- **30 pola tata bahasa** dengan dua contoh per pola (60 contoh).
- **20 dialog orisinal** dengan empat giliran per dialog (80 giliran).
- **10 pengantar pelafalan**, mencakup nada, inisial, final, dan perubahan nada.

Kelengkapan 300/300 mengacu pada **daftar kosakata sumber**, bukan klaim bahwa aplikasi telah memetakan setiap tugas, topik, karakter tulis, atau butir tata bahasa silabus resmi. Pola tata bahasa, contoh, dialog, dan kuis adalah materi belajar Lingo10; bukan soal resmi ujian. Beberapa kalimat memakai kosakata tambahan untuk konteks yang alami, misalnya nama orang/tempat atau penggolong. Aplikasi tidak menilai kelulusan ujian atau memberi skor pelafalan terakreditasi.

## Sumber primer dan dataset

1. [Chinese Testing International — HSK](https://www.chinesetest.cn/hsk). Portal penyelenggara memuat tautan **Test Syllabus**, **Sample Questions**, serta penjelasan HSK baru. Silabus memiliki komponen tugas, topik, kosakata, tata bahasa, dan karakter.
2. [Silabus ujian HSK, terbitan 2025](https://download.chinesetest.cn/newhsk-site/Syllabus/H_DG_1110.pdf). Rujukan versi kurikulum. Tidak menyalin buku teks atau bank soal komersial.
3. [marpalo/hsk-vocabulary-dataset](https://github.com/marpalo/hsk-vocabulary-dataset), berkas [`data/hsk30-words-1.json`](https://raw.githubusercontent.com/marpalo/hsk-vocabulary-dataset/main/data/hsk30-words-1.json). Snapshot lokal ada di `src/content/mandarin/sources/hsk30-words-1.json`; hash SHA-256 tercatat di `metadata.json`. Transkripsi ini memiliki **300 entri**, termasuk penanda homonim seperti `本1`, `点1`, dan `会1`.
4. **Data: [chinese-typing-practice.com/data/](https://chinese-typing-practice.com/data/)** — lisensi transkripsi, skema, dan referensi silang **CC BY 4.0**. Salinan lisensi upstream dipertahankan di `sources/LICENSE`.
5. Layer kamus `full_definitions` pada snapshot upstream berasal dari **[CC-CEDICT](https://cc-cedict.org)**, **[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)**. `sources/NOTICE.md` dan metadata `cedict` snapshot dipertahankan. UI tidak memuat seluruh layer definisi Inggris ini.

HSK 3.0 sering digunakan untuk dua dokumen berbeda: standar tingkat kemampuan tahun 2021 dan silabus ujian 2025. Dataset aplikasi mengikuti **silabus ujian 2025**, bukan daftar HSK 2.0 sebanyak 150 kata, dan bukan menamai daftar 500 kata standar 2021 sebagai daftar ujian yang sama. Tanggal pelaksanaan ujian harus dicek ke penyelenggara; aplikasi tidak menetapkan tanggal atau menjanjikan format ujian resmi.

## Transformasi dan materi orisinal

- `sourceId` dan `sourceWord` menyimpan identitas asli setiap entri. `hanzi` hanya menghilangkan digit penanda homonim dari tampilan; jumlah entri tetap 300.
- Pinyin mengikuti `official_definitions` sumber. Entri ungkapan yang kosong dilengkapi secara editorial: 不客气, 打电话, 没关系, 你好, 下雨, 做饭. Bacaan netral yang lazim digunakan untuk 学生 dan bentuk turunannya serta 小朋友. Perbedaan pinyin kata kamus dan perubahan nada dalam contoh kalimat memang mungkin terjadi.
- Arti Indonesia, contoh kalimat, pengelompokan unit, penjelasan tata bahasa, dialog, dan pengantar pelafalan disusun untuk Lingo10. Materi tambahan tidak disalin dari buku HSK Standard Course atau soal ujian berhak cipta.
- Berkas `vocabulary.tsv` dan `vocabulary-new.tsv` adalah catatan editorial berformat `hanzi|arti|unit|contoh|pinyin contoh|arti contoh`. Empat entri yang hanya ada pada catatan lama — 北京, 后面, 前面, 小姐 — **tidak** dimasukkan sebagai kosakata inti HSK 3.0. Materi aktif ada di `vocabulary.json` dan selalu dicocokkan dengan snapshot HSK 3.0.
- Snapshot HSK 2.0 disimpan untuk jejak penelitian saja; `index.ts` tidak mengimpornya.

Dataset kurasi Lingo10 beserta terjemahan/contoh didistribusikan sebagai **CC BY-SA 4.0**, dengan atribusi kepada Lingo10 contributors serta sumber di atas. Lisensi konten ini tidak mengubah lisensi kode aplikasi. Pertahankan atribusi, catat perubahan, dan gunakan lisensi kompatibel yang sama untuk turunan konten.

## Unduhan dan validasi

Dataset yang sama dengan aplikasi dapat diunduh di `/data/hsk1-3.0-indonesia.json`. Atribusi, lisensi, sumber, hash, dan catatan cakupan ikut berada dalam berkas tersebut.

Jalankan dari root proyek:

```powershell
node scripts/validate-mandarin.mjs
```

Validator memeriksa 300/300 cakupan sumber, ID unik, data wajib dan pinyin terisi, contoh memuat kata sasaran, seluruh unit terpakai, relasi dialog, integritas snapshot, serta kesamaan data unduhan dengan data aplikasi. Validator tidak menggantikan penyuntingan bahasa oleh pengajar Mandarin; review pedagogis manusia tetap bermanfaat sebelum klaim persiapan ujian menyeluruh.

export interface RubricItem {
  id: string;
  label: string;
  description: string;
  exampleMarker: string;
}

export interface UsefulPhrase {
  phrase: string;
  meaningId: string;
}

export interface Scenario {
  id: "project-story" | "self-introduction" | "recruiter-followup";
  titleId: string;
  titleEn: string;
  shortDescriptionId: string;
  targetDurationSeconds: number;
  aiEnabled: boolean;
  badgeText: string;
  openingQuestion: string;
  openingQuestionHintId: string;
  audioFile: string;
  sampleAnswer: string;
  sampleAnswerNotesId: string[];
  rubric: RubricItem[];
  usefulPhrases: UsefulPhrase[];
  defaultFollowUp: string;
}

export const SCENARIOS: readonly Scenario[] = [
  {
    id: "project-story",
    titleId: "Cerita Proyek",
    titleEn: "Project Story",
    shortDescriptionId:
      "Ceritakan proyek kuliah, magang, atau proyek pribadi yang kamu banggakan beserta peran dan hasil nyatanya.",
    targetDurationSeconds: 60,
    aiEnabled: true,
    badgeText: "MVP Aktif • Simulasi AI + Mandiri",
    openingQuestion:
      "Tell me about a project you’re proud of. What was your role?",
    openingQuestionHintId:
      "Jelaskan proyek apa yang kamu buat, peran spesifikmu (bukan hanya tim), kendala yang kamu atasi, dan dampaknya dalam 45–60 detik.",
    audioFile: "/audio/project-story.mp3",
    sampleAnswer:
      "In my final semester, I built a web-based event registration platform for our campus tech community with three teammates. I was responsible for designing the database and building the check-in dashboard. During testing, we noticed that manual ticket verification took too long, so I added a QR code check-in flow and analyzed the registration data from 240 students. As a result, we cut check-in queue time by half and reached a 95 percent attendance confirmation rate.",
    sampleAnswerNotesId: [
      "Langsung membuka dengan konteks proyek dan skala tim dalam satu kalimat singkat.",
      "Memakai 'I was responsible for...' dan past tense ('built', 'analyzed', 'cut') agar peran pribadi terdengar jelas.",
      "Menutup dengan hasil terukur ('240 students', 'cut queue time by half') bukan sekadar 'the project was successful'.",
    ],
    rubric: [
      {
        id: "context",
        label: "Konteks & Tujuan Proyek",
        description:
          "Menjelaskan secara ringkas proyek apa yang dibuat dan masalah apa yang ingin diselesaikan.",
        exampleMarker: "In my final semester, I built... to solve...",
      },
      {
        id: "role",
        label: "Peran Spesifik Pribadi",
        description:
          "Membedakan tugasmu sendiri dengan tugas tim memakai subjek 'I', bukan hanya 'we'.",
        exampleMarker: "I was responsible for... / My main role was...",
      },
      {
        id: "action",
        label: "Tindakan & Penyelesaian Masalah",
        description:
          "Menyebutkan langkah konkret atau keputusan yang kamu ambil saat menghadapi tantangan.",
        exampleMarker: "When we faced..., I redesigned / I analyzed...",
      },
      {
        id: "result",
        label: "Hasil Nyata & Past Tense",
        description:
          "Menyertakan dampak (angka, waktu hemat, atau feedback pengguna) dengan past tense yang konsisten.",
        exampleMarker: "As a result, we reduced... by 40% / helped 120 users.",
      },
    ],
    usefulPhrases: [
      {
        phrase: "I was responsible for...",
        meaningId: "Saya bertanggung jawab untuk...",
      },
      {
        phrase: "To solve this problem, I...",
        meaningId: "Untuk menyelesaikan masalah ini, saya...",
      },
      {
        phrase: "I analyzed the data and found that...",
        meaningId: "Saya menganalisis data dan menemukan bahwa...",
      },
      {
        phrase: "As a result, we reduced... by...",
        meaningId: "Hasilnya, kami mengurangi... sebesar...",
      },
    ],
    defaultFollowUp: "How did you measure the result?",
  },
  {
    id: "self-introduction",
    titleId: "Perkenalan Diri",
    titleEn: "Self Introduction",
    shortDescriptionId:
      "Susun perkenalan singkat yang menghubungkan latar belakang kuliah, pengalaman relevan, dan alasan melamar posisi ini.",
    targetDurationSeconds: 60,
    aiEnabled: false,
    badgeText: "Latihan Mandiri • AI Segera Hadir",
    openingQuestion:
      "Tell me about yourself and why you’re interested in this role.",
    openingQuestionHintId:
      "Gunakan pola Present → Past → Future: siapa kamu sekarang, pengalaman paling relevan, dan kenapa posisi ini cocok dengan tujuanmu.",
    audioFile: "/audio/self-introduction.mp3",
    sampleAnswer:
      "I’m a final-year Informatics student at Institut Teknologi Bandung focusing on product-oriented web development. Over the past year, I interned as a junior frontend engineer at a local edtech startup, where I improved mobile page load times by 30 percent and collaborated closely with designers. I’m excited about this role because your team builds tools for Indonesian learners, and I want to contribute my frontend skills to products with clear daily impact.",
    sampleAnswerNotesId: [
      "Menghindari biodata tidak relevan (umur, alamat, hobi acak) dan langsung fokus ke latar belakang profesional.",
      "Menyebut satu bukti pencapaian konkret dari magang atau organisasi.",
      "Mengaitkan motivasi melamar langsung dengan misi perusahaan.",
    ],
    rubric: [
      {
        id: "present",
        label: "Profil Saat Ini (Present)",
        description:
          "Menyebut jurusan/status saat ini serta bidang fokus utamamu secara ringkas.",
        exampleMarker: "I’m a fresh graduate in... focusing on...",
      },
      {
        id: "past",
        label: "Bukti Pengalaman Relevan (Past)",
        description:
          "Mengangkat 1–2 pengalaman proyek, magang, atau organisasi yang nyambung dengan posisi.",
        exampleMarker: "During my internship, I built / led / improved...",
      },
      {
        id: "future",
        label: "Alasan Melamar (Future)",
        description:
          "Menjelaskan kenapa kamu tertarik pada posisi dan perusahaan ini.",
        exampleMarker: "I’m excited about this role because...",
      },
      {
        id: "clarity",
        label: "Alur Ringkas & Percaya Diri",
        description:
          "Tetap fokus di bawah 60 detik tanpa membaca ulang seluruh CV.",
        exampleMarker: "Struktur 3–4 kalimat padat tanpa berputar-putar.",
      },
    ],
    usefulPhrases: [
      {
        phrase: "I’m a final-year student majoring in...",
        meaningId: "Saya mahasiswa tingkat akhir jurusan...",
      },
      {
        phrase: "Most recently, I worked on...",
        meaningId: "Terbaru, saya mengerjakan...",
      },
      {
        phrase: "What excites me about this role is...",
        meaningId: "Hal yang membuat saya antusias dengan posisi ini adalah...",
      },
    ],
    defaultFollowUp: "Which of your past experiences best prepared you for this role?",
  },
  {
    id: "recruiter-followup",
    titleId: "Pertanyaan Lanjutan Recruiter",
    titleEn: "Recruiter Follow-Up",
    shortDescriptionId:
      "Latih respon cepat saat recruiter menggali kendala terbesar, keputusan sulit, atau hal yang akan kamu perbaiki.",
    targetDurationSeconds: 60,
    aiEnabled: false,
    badgeText: "Latihan Mandiri • AI Segera Hadir",
    openingQuestion:
      "What was the biggest challenge you faced in that project, and what would you do differently next time?",
    openingQuestionHintId:
      "Pilih satu kendala spesifik (bukan menyalahkan orang lain), jelaskan langkah perbaikanmu, lalu tutup dengan pelajaran konkret.",
    audioFile: "/audio/recruiter-followup.mp3",
    sampleAnswer:
      "The biggest challenge was aligning our API contract between frontend and backend when the deadline was two weeks away. Because we didn’t document edge cases early, several forms broke during integration. I stepped in to write a shared request-response checklist and ran a 15-minute daily sync until integration passed. Next time, I would agree on the API schema and test with mock data in week one so we catch mismatches much earlier.",
    sampleAnswerNotesId: [
      "Menjelaskan masalah secara objektif tanpa menyalahkan rekan tim.",
      "Menunjukkan inisiatif nyata ('I stepped in to write...').",
      "Menjawab bagian kedua pertanyaan ('Next time, I would...') secara spesifik.",
    ],
    rubric: [
      {
        id: "specific-challenge",
        label: "Kendala Spesifik & Objektif",
        description:
          "Menyebut tantangan nyata (teknis, waktu, komunikasi) tanpa terdengar defensif atau menyalahkan tim.",
        exampleMarker: "The biggest challenge was...",
      },
      {
        id: "ownership",
        label: "Inisiatif & Solusi",
        description:
          "Menunjukkan tindakan pribadi untuk menyelesaikan hambatan tersebut.",
        exampleMarker: "I stepped in to... / I proposed...",
      },
      {
        id: "reflection",
        label: "Refleksi Masa Depan",
        description:
          "Menjawab apa yang akan dilakukan berbeda di proyek berikutnya memakai 'would'.",
        exampleMarker: "Next time, I would... so that...",
      },
    ],
    usefulPhrases: [
      {
        phrase: "The biggest challenge was...",
        meaningId: "Tantangan terbesarnya adalah...",
      },
      {
        phrase: "Looking back, I learned that...",
        meaningId: "Kalau dilihat lagi, saya belajar bahwa...",
      },
      {
        phrase: "Next time, I would...",
        meaningId: "Lain kali, saya akan...",
      },
    ],
    defaultFollowUp: "How did your teammates respond to that change?",
  },
] as const;

export type ScenarioId = Scenario["id"];

export function getScenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find((scenario) => scenario.id === id);
}

export function isValidScenarioId(id: string): id is ScenarioId {
  return SCENARIOS.some((scenario) => scenario.id === id);
}

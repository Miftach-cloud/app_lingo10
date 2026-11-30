import { getScenarioById } from "@/content/scenarios";
import { FeedbackSchema, type FeedbackPayload } from "@/lib/schemas";

export interface MockTranscriptionResult {
  transcript: string;
  provider: "mock";
  model: "mock-transcriber-v1";
  isMock: true;
  audioSeconds: number;
}

export interface MockFeedbackResult {
  feedback: FeedbackPayload;
  provider: "mock";
  model: "mock-coach-v1";
  isMock: true;
  inputTokens: number;
  outputTokens: number;
}

const MOCK_TRANSCRIPTS_BY_SCENARIO: Record<string, string[]> = {
  "project-story": [
    "In my final semester, I make a web application for campus club registration with three teammates. I help build the dashboard and analyze the survey data from students so the committee can check attendance faster.",
    "In my final semester, I was responsible for building the check-in dashboard for our campus club registration web app. I analyzed survey data from 180 students and added a QR check-in flow, which reduced registration queue time by about 40 percent.",
    "During my final semester, I led the frontend and check-in dashboard for a campus event platform used by 240 students. I was responsible for simplifying the registration flow after noticing slow manual verification. As a result, we cut queue time in half and achieved 95 percent confirmed attendance.",
  ],
  "self-introduction": [
    "Hello, I am a fresh graduate in Information Systems. During college I join a student tech community and I make several web projects. I want to apply here because I want to learn more.",
    "I’m a fresh graduate in Information Systems focusing on web development. During my final year, I interned at a local startup where I built internal reporting dashboards. I’m excited about this role because I want to contribute to user-facing products that solve everyday problems.",
  ],
  "recruiter-followup": [
    "The biggest problem is our backend and frontend did not match near the deadline. So I talk to my teammate and we fix it together.",
    "The biggest challenge was aligning our API contract two weeks before launch. I stepped in to create a shared checklist and ran brief daily syncs until integration passed. Next time, I would finalize the API schema in week one.",
  ],
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function runMockTranscription(params: {
  scenarioId: string;
  attemptNo: number;
  durationSeconds: number;
}): Promise<MockTranscriptionResult> {
  // Brief simulated latency to mirror real UX without slowing tests down
  await sleep(350);

  const candidates =
    MOCK_TRANSCRIPTS_BY_SCENARIO[params.scenarioId] ??
    MOCK_TRANSCRIPTS_BY_SCENARIO["project-story"];

  const index = Math.min(Math.max(params.attemptNo - 1, 0), candidates.length - 1);

  return {
    transcript: candidates[index],
    provider: "mock",
    model: "mock-transcriber-v1",
    isMock: true,
    audioSeconds: Math.max(1, Math.round(params.durationSeconds)),
  };
}

export async function runMockFeedback(params: {
  scenarioId: string;
  answerText: string;
  attemptNo: number;
}): Promise<MockFeedbackResult> {
  await sleep(350);

  const scenario = getScenarioById(params.scenarioId);
  const trimmed = params.answerText.trim();
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const lower = trimmed.toLowerCase();

  const hasPresentVerbMistake =
    /\bi\s+(make|build|help|analyze|work|do|create|manage)\b/.test(lower);
  const hasMetric = /\b\d+(%| percent| students| users| weeks| days| hours| half|x)?\b/.test(
    lower,
  );
  const mentionsPersonalRole =
    /\b(i was responsible|my role|i built|i designed|i analyzed|i led|i created|i developed)\b/.test(
      lower,
    );

  let rawFeedback: FeedbackPayload;

  if (wordCount < 18) {
    rawFeedback = {
      languageCorrection:
        "Use complete past-tense sentences such as ‘I built the feature and analyzed the data’ instead of short fragments.",
      contentSuggestion:
        "Jawabanmu masih terlalu singkat. Tambahkan konteks proyek, peran spesifikmu sendiri, dan satu hasil nyata yang kamu capai.",
      followUpQuestion:
        scenario?.defaultFollowUp ?? "What was your specific contribution and what result did you achieve?",
      reviewPhrase: "I was responsible for...",
    };
  } else if (hasPresentVerbMistake) {
    rawFeedback = {
      languageCorrection:
        "Use ‘I built’ and ‘I analyzed the data’ (past tense) when describing a completed project.",
      contentSuggestion: mentionsPersonalRole
        ? "Peranmu sudah mulai terlihat. Tambahkan angka atau hasil konkret agar dampak kerjamu lebih meyakinkan recruiter."
        : "Jelaskan peranmu secara spesifik (pisahkan tugasmu dari tim) dan hasil yang benar-benar kamu capai.",
      followUpQuestion: hasMetric
        ? "What was the hardest technical or teamwork challenge during that project?"
        : "How did you measure the result?",
      reviewPhrase: "I was responsible for...",
    };
  } else if (params.attemptNo >= 2 && hasMetric && mentionsPersonalRole) {
    rawFeedback = {
      languageCorrection:
        "Good past-tense consistency! Try tightening transitions with ‘As a result, we reduced...’ for smoother flow.",
      contentSuggestion:
        "Peningkatan yang solid dibanding percobaan awal: peran pribadi dan hasil terukur sudah jelas. Untuk tahap lanjutan, siap-siap menjelaskan satu keputusan sulit yang kamu ambil.",
      followUpQuestion:
        "If you had two more weeks on this project, what would you improve first?",
      reviewPhrase: "As a result, we reduced...",
    };
  } else {
    rawFeedback = {
      languageCorrection:
        "Use ‘I analyzed the data’ for a completed project and keep verb tenses consistent throughout your story.",
      contentSuggestion: hasMetric
        ? "Hasil terukur sudah bagus! Pastikan peran spesifikmu dan tantangan utama di proyek juga disebut dengan jelas."
        : "Jelaskan peranmu dan hasil yang benar-benar kamu capai, misalnya jumlah pengguna, waktu yang dihemat, atau feedback tim.",
      followUpQuestion:
        scenario?.defaultFollowUp ?? "How did you measure the result?",
      reviewPhrase: "I was responsible for...",
    };
  }

  const validated = FeedbackSchema.parse(rawFeedback);
  const estimatedInputTokens = Math.max(40, Math.round(wordCount * 1.4) + 120);
  const estimatedOutputTokens = 95;

  return {
    feedback: validated,
    provider: "mock",
    model: "mock-coach-v1",
    isMock: true,
    inputTokens: estimatedInputTokens,
    outputTokens: estimatedOutputTokens,
  };
}

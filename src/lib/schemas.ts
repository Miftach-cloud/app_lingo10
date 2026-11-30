import { z } from "zod";
import { isValidScenarioId } from "@/content/scenarios";

export const FeedbackSchema = z.object({
  languageCorrection: z
    .string()
    .trim()
    .min(1, "languageCorrection tidak boleh kosong")
    .max(600, "languageCorrection terlalu panjang"),
  contentSuggestion: z
    .string()
    .trim()
    .min(1, "contentSuggestion tidak boleh kosong")
    .max(600, "contentSuggestion terlalu panjang"),
  followUpQuestion: z
    .string()
    .trim()
    .min(1, "followUpQuestion tidak boleh kosong")
    .max(400, "followUpQuestion terlalu panjang"),
  reviewPhrase: z
    .string()
    .trim()
    .min(1, "reviewPhrase tidak boleh kosong")
    .max(300, "reviewPhrase terlalu panjang"),
});

export type FeedbackPayload = z.infer<typeof FeedbackSchema>;

export const CreateSessionSchema = z.object({
  scenarioId: z
    .string()
    .trim()
    .refine((value) => isValidScenarioId(value), {
      message: "Skenario tidak ditemukan.",
    }),
});

export const SessionIdParamSchema = z.string().uuid("ID sesi tidak valid.");

export const TranscribeMetaSchema = z.object({
  attemptNo: z.coerce.number().int().min(1).max(20),
  durationSeconds: z.coerce.number().min(1).max(600),
});

export const FeedbackRequestSchema = z.object({
  attemptNo: z.coerce.number().int().min(1).max(20),
  answerText: z
    .string()
    .trim()
    .min(5, "Jawaban terlalu singkat. Tulis minimal beberapa kata bahasa Inggris.")
    .max(4000, "Jawaban terlalu panjang (maksimal 4.000 karakter)."),
  inputMode: z.enum(["voice", "text"]).default("voice"),
});

export type AttemptProcessingStatus =
  | "draft"
  | "transcribing"
  | "transcribed"
  | "evaluating"
  | "completed"
  | "failed";

export interface PracticeAttemptRow {
  id: string;
  session_id: string;
  attempt_no: number;
  input_mode: "voice" | "text";
  transcript_text: string | null;
  confirmed_text: string | null;
  feedback: FeedbackPayload | null;
  is_mock: boolean;
  processing_status: AttemptProcessingStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface PracticeSessionRow {
  id: string;
  user_id: string;
  scenario_id: string;
  quota_date: string;
  status: "in_progress" | "completed";
  started_at: string;
  completed_at: string | null;
  deleted_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface GlobalCapacityStatus {
  quotaDate: string;
  used: number;
  limit: number;
  remaining: number;
  available: boolean;
}

export interface SessionSummary {
  sessionId: string;
  scenarioId: string;
  quotaDate: string;
  status: "in_progress" | "completed";
  completedAt: string | null;
  totalAttempts: number;
  completedAttempts: number;
  hasRetry: boolean;
  hasMockOutput: boolean;
  reviewPhrases: string[];
  latestFeedback: FeedbackPayload | null;
  attempts: PracticeAttemptRow[];
}

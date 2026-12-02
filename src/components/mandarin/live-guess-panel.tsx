"use client";

import { useState } from "react";
import { Lightbulb, Send, Volume2 } from "lucide-react";
import {
  gameHint,
  type GuessGame,
  type GuessMode,
} from "@/lib/mandarin/live-game";

export function LiveGuessPanel({
  game,
  companionName,
  disabled,
  canSubmit,
  canPlayAudio,
  showHint,
  onStart,
  onSubmitGuess,
  onRequestHint,
  onReveal,
  onNext,
  onStop,
  onSpeakAnswer,
}: {
  game: GuessGame | null;
  companionName: string;
  disabled: boolean;
  canSubmit: boolean;
  canPlayAudio: boolean;
  showHint: boolean;
  onStart: (mode: GuessMode) => void;
  onSubmitGuess: (answer: string) => void;
  onRequestHint: () => void;
  onReveal: () => void;
  onNext: () => void;
  onStop: () => void;
  onSpeakAnswer: (hanzi: string) => void;
}) {
  const [inlineGuess, setInlineGuess] = useState("");
  const name = companionName.trim() || "Zhao Lusi";

  if (!game) {
    return (
      <div className="bao-game-picker" aria-label={`Permainan bersama ${name}`}>
        <span>Main sambil belajar</span>
        <button
          disabled={disabled}
          onClick={() => onStart("word")}
          type="button"
        >
          🧩 Tebak kata
        </button>
        <button
          disabled={disabled}
          onClick={() => onStart("sentence")}
          type="button"
        >
          💬 Tebak kalimat
        </button>
      </div>
    );
  }

  const q = game.questions[game.index];
  const revealed = game.status !== "guessing";
  const effectiveHintLevel = showHint ? Math.max(1, game.hintLevel) : game.hintLevel;

  const handleInlineSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = inlineGuess.trim();
    if (!clean || !canSubmit) return;
    setInlineGuess("");
    onSubmitGuess(clean);
  };

  return (
    <section
      className="bao-game-card"
      aria-label={game.mode === "word" ? "Tebak kata" : "Tebak kalimat"}
    >
      <div className="bao-game-meta">
        <strong>
          {game.mode === "word" ? "🧩 Tebak kata" : "💬 Tebak kalimat"}
        </strong>
        <div className="bao-game-dots" aria-label={`Soal ${game.index + 1} dari ${game.questions.length}`}>
          {game.results.map((res, idx) => (
            <span
              key={game.questions[idx]?.id ?? idx}
              className={`bao-game-dot ${res} ${idx === game.index ? "current" : ""}`}
            />
          ))}
        </div>
        <span className="bao-game-score">
          {game.correct}/{game.questions.length} benar
        </span>
        <button
          type="button"
          onClick={onStop}
          aria-label="Keluar permainan"
          title="Keluar dari permainan"
        >
          ×
        </button>
      </div>

      <small>
        {game.mode === "word"
          ? "APA BAHASA MANDARINNYA KATA INI?"
          : "TERJEMAHKAN KALIMAT INI KE MANDARIN"}
      </small>
      <h2>{q.meaning}</h2>

      {!revealed && (
        <>
          <form className="bao-game-input" onSubmit={handleInlineSubmit}>
            <input
              type="text"
              value={inlineGuess}
              onChange={(e) => setInlineGuess(e.target.value)}
              placeholder="Ketik Hanzi/Pinyin di sini, atau tahan mic…"
              maxLength={160}
              disabled={!canSubmit}
            />
            <button
              type="submit"
              disabled={!canSubmit || !inlineGuess.trim()}
              aria-label="Cek tebakan"
            >
              <Send size={15} />
              <span>Cek</span>
            </button>
          </form>

          {effectiveHintLevel > 0 && (
            <div className="bao-game-hint" role="status">
              <p>💡 {gameHint(game, 1)}</p>
              {effectiveHintLevel >= 2 && (
                <p className="bao-game-hint-sub">✨ {gameHint(game, 2)}</p>
              )}
            </div>
          )}
        </>
      )}

      <div aria-live="polite">
        {!revealed && game.attempts > 0 && (
          <p
            className={`bao-game-feedback ${game.lastMatchKind === "close" ? "close" : ""}`}
          >
            {game.lastMatchKind === "close"
              ? `🔥 Hampir tepat! Sedikit lagi — cek pelafalan atau katanya. Tebakanmu: “${game.lastAnswer}”`
              : `Belum pas nih. Coba ucapkan/ketik lagi atau minta petunjuk. Tebakanmu: “${game.lastAnswer}”`}
          </p>
        )}

        {revealed && (
          <div className={`bao-game-answer ${game.status}`}>
            <div className="bao-game-answer-top">
              <strong>
                {game.status === "correct"
                  ? "✓ Betul! Keren banget."
                  : "Jawaban yang benar:"}
              </strong>
              <button
                type="button"
                className="bao-game-speak"
                disabled={!canPlayAudio}
                onClick={() => onSpeakAnswer(q.hanzi)}
                aria-label="Dengarkan pelafalan jawaban"
              >
                <Volume2 size={15} />
                <span>Dengar</span>
              </button>
            </div>
            <p lang="zh-CN" className="hanzi">
              {q.hanzi}
            </p>
            <span className="bao-game-answer-pinyin">{q.pinyin}</span>
            {q.example && (
              <div className="bao-game-example">
                <small>CONTOH KALIMAT</small>
                <p lang="zh-CN" className="hanzi">
                  {q.example.hanzi}
                </p>
                <span>
                  {q.example.pinyin} · {q.example.meaning}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {revealed && (
        <div className="bao-game-practice">
          <p>
            Ulangi, lalu ngobrol pakai kata ini. Latihan lanjut tidak mengubah
            skor; boleh langsung ke soal berikutnya.
          </p>
          <form className="bao-game-input" onSubmit={handleInlineSubmit}>
            <input
              aria-label="Balasan latihan lanjut"
              value={inlineGuess}
              onChange={(e) => setInlineGuess(e.target.value)}
              placeholder={`Balas ${name} di sini, atau pakai mic…`}
              maxLength={240}
              disabled={!canSubmit}
            />
            <button
              type="submit"
              aria-label="Kirim balasan latihan"
              disabled={!canSubmit || !inlineGuess.trim()}
            >
              <Send size={15} />
              <span>Kirim</span>
            </button>
          </form>
        </div>
      )}

      <div className="bao-game-actions">
        {revealed ? (
          <button
            type="button"
            className="primary"
            disabled={disabled}
            onClick={() => {
              setInlineGuess("");
              onNext();
            }}
          >
            {game.index === game.questions.length - 1
              ? "Selesai · simpan skor"
              : "Soal berikutnya →"}
          </button>
        ) : (
          <>
            <button
              type="button"
              disabled={effectiveHintLevel >= 2}
              onClick={onRequestHint}
            >
              <Lightbulb size={14} />
              <span>
                {effectiveHintLevel === 0
                  ? "Petunjuk 1"
                  : effectiveHintLevel === 1
                    ? "Petunjuk 2"
                    : "Petunjuk terbuka"}
              </span>
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setInlineGuess("");
                onReveal();
              }}
            >
              Buka jawaban
            </button>
          </>
        )}
      </div>
    </section>
  );
}

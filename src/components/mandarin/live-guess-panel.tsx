"use client";

import { gameHint, type GuessGame, type GuessMode } from "@/lib/mandarin/live-game";

export function LiveGuessPanel({ game, busy, showHint, onStart, onReveal, onNext, onStop }: {
  game: GuessGame | null; busy: boolean; showHint: boolean;
  onStart: (mode: GuessMode) => void; onReveal: () => void; onNext: () => void; onStop: () => void;
}) {
  if (!game) return <div className="bao-game-picker" aria-label="Permainan bersama Bao"><span>Main sambil belajar</span><button disabled={busy} onClick={() => onStart("word")} type="button">🧩 Tebak kata</button><button disabled={busy} onClick={() => onStart("sentence")} type="button">💬 Tebak kalimat</button></div>;
  const q = game.questions[game.index];
  const revealed = game.status !== "guessing";
  return <section className="bao-game-card" aria-label={game.mode === "word" ? "Tebak kata" : "Tebak kalimat"}>
    <div className="bao-game-meta"><strong>{game.mode === "word" ? "🧩 Tebak kata" : "💬 Tebak kalimat"}</strong><span>{game.index + 1}/{game.questions.length} · {game.correct} benar</span><button type="button" onClick={onStop} disabled={busy} aria-label="Keluar permainan">×</button></div>
    <small>APA BAHASA MANDARINNYA?</small><h2>{q.meaning}</h2>
    {!revealed && <p>Jawab dengan Hanzi atau pinyin, lewat mikrofon atau tombol Ketik.</p>}
    {showHint && !revealed && <p className="bao-game-hint">💡 {gameHint(game)}</p>}
    <div aria-live="polite">{!revealed && game.attempts > 0 && <p className="bao-game-feedback">Belum cocok dengan contoh HSK. Coba lagi atau buka jawabannya. Jawaban terakhir: “{game.lastAnswer}”</p>}
    {revealed && <div className="bao-game-answer"><strong>{game.status === "correct" ? "✓ Betul!" : "Kita pelajari jawabannya, yuk."}</strong><p lang="zh-CN">{q.hanzi}</p><span>{q.pinyin}</span></div>}</div>
    <div className="bao-game-actions">{revealed ? <button type="button" disabled={busy} onClick={onNext}>{game.index === game.questions.length - 1 ? "Selesai · lihat skor" : "Soal berikutnya →"}</button> : <button type="button" disabled={busy} onClick={onReveal}>Belum tahu? Buka jawaban</button>}</div>
  </section>;
}

"use client";

import { useState } from "react";
import { Bookmark, Check, CheckCircle2, Headphones, RotateCcw, Volume2, X } from "lucide-react";
import { vocabulary, type Vocabulary, type Unit } from "@/content/mandarin";
import { createQuestions, type ExerciseMode, type Question } from "@/lib/mandarin/exercises";
import { reviewWord, saveSession, speechOptionsFromProgress, updateProgress, useProgress } from "@/lib/mandarin/progress";
import { useMandarinSpeech } from "@/lib/mandarin/speech";

export function SoundButton({ text, label = "Dengarkan", large = false }: { text: string; label?: string; large?: boolean }) {
  const speech = useMandarinSpeech();
  const { progress } = useProgress();
  return <span className="sound-wrap"><button className={large ? "btn secondary" : "icon-button"} aria-label={label} title={label} onClick={() => speech.speaking ? speech.stop() : void speech.speak(text, speechOptionsFromProgress(progress))}><Volume2 size={large ? 20 : 18} />{large && (speech.loading ? "Memuat suara…" : speech.speaking ? "Hentikan" : label)}</button>{speech.error && <span className="audio-error" role="status">{speech.error}</span>}</span>;
}

export function WordCard({ word, compact = false }: { word: Vocabulary; compact?: boolean }) {
  const { progress } = useProgress();
  const saved = progress.bookmarks.includes(word.id);
  const learned = Boolean(progress.reviews[word.id]);
  return <article className={`word-card ${compact ? "compact" : ""}`}>
    <div className="row between"><div className="row" style={{ gap: 6 }}><span className={`pill ${learned ? "green" : "muted"}`}>{learned ? "Sudah dipelajari" : "Kata baru"}</span>{word.pos && <span className="word-pos-tag">{word.pos}</span>}</div><button className={`icon-button ${saved ? "bookmarked" : ""}`} aria-label={`${saved ? "Hapus simpanan" : "Simpan"} ${word.hanzi}`} aria-pressed={saved} onClick={() => updateProgress(p => ({ ...p, bookmarks: saved ? p.bookmarks.filter(id => id !== word.id) : [...p.bookmarks, word.id] }))}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /></button></div>
    <div className="row between"><div><h3 lang="zh-CN" className="hanzi word-hanzi">{word.hanzi}</h3><p className="pinyin">{word.pinyin}</p></div><SoundButton text={word.hanzi} label={`Dengarkan ${word.hanzi}`} /></div>
    <p className="word-meaning">{word.meaning}</p>
    {!compact && <div className="word-example"><p lang="zh-CN" className="hanzi">{word.example.hanzi}</p><p className="pinyin">{word.example.pinyin}</p><p>{word.example.meaning}</p><SoundButton text={word.example.hanzi} label="Dengarkan contoh" /></div>}
  </article>;
}

export function Lesson({ unit, onClose, onQuiz }: { unit: Unit; onClose: () => void; onQuiz: (words: Vocabulary[]) => void }) {
  const words = vocabulary.filter(v => v.unitId === unit.id);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const [remembered, setRemembered] = useState(0);
  const word = words[index];
  function next(correct: boolean) {
    reviewWord(word.id, correct);
    const nextRemembered = remembered + Number(correct);
    setRemembered(nextRemembered);
    if (index + 1 === words.length) { setDone(true); saveSession(unit.title, nextRemembered, words.length); }
    else { setIndex(index + 1); setRevealed(false); }
  }
  return <section className="study-panel">
    <div className="section-heading"><div><span className="eyebrow">KARTU BELAJAR</span><h2>{unit.title}</h2></div><button className="icon-button" aria-label="Tutup pelajaran" onClick={onClose}><X /></button></div>
    {done ? <div className="result-screen"><span className="success-orb"><CheckCircle2 size={42} /></span><h2>Satu langkah lebih lancar!</h2><p>Kamu sudah mengulas {words.length} kata di unit ini. Sekarang coba tanpa melihat artinya.</p><button className="btn primary" onClick={() => onQuiz(words)}>Uji pemahamanku</button><button className="btn secondary" onClick={onClose}>Kembali ke jalur belajar</button></div> : <>
      <div className="row between subtle"><span>Kata {index + 1} dari {words.length}</span><span>Ingat dulu, baru buka artinya</span></div><div className="progress-track"><span style={{ width: `${(index / words.length) * 100}%` }} /></div>
      <div className="flashcard"><span className="pill green">HSK 1 · 3.0</span><h2 className="hanzi flash-hanzi" lang="zh-CN">{word.hanzi}</h2><p className="pinyin">{word.pinyin}</p><SoundButton text={word.hanzi} large />
      {revealed ? <div className="revealed"><h3>{word.meaning}</h3><p className="hanzi" lang="zh-CN">{word.example.hanzi}</p><p className="pinyin">{word.example.pinyin}</p><p>{word.example.meaning}</p><SoundButton text={word.example.hanzi} label="Dengarkan contoh kalimat" /></div> : <button className="btn secondary reveal-button" onClick={() => setRevealed(true)}>Lihat arti & contoh</button>}</div>
      {revealed && <div className="row study-actions"><button className="btn secondary" onClick={() => next(false)}><RotateCcw size={18} />Perlu diulang</button><button className="btn primary" onClick={() => next(true)}><Check size={18} />Sudah ingat</button></div>}
    </>}
  </section>;
}

export function Quiz({ pool = vocabulary, mode = "meaning", count = 10, onClose }: { pool?: Vocabulary[]; mode?: ExerciseMode; count?: number; onClose: () => void }) {
  const [questions] = useState<Question[]>(() => createQuestions(pool, vocabulary, mode, count));
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const speech = useMandarinSpeech();
  const { progress } = useProgress();
  const q = questions[index];
  const correct = chosen === q?.answer;
  const title = mode === "exam" ? "Evaluasi HSK 1" : mode === "listening" ? "Latihan mendengar" : mode === "hanzi" ? "Kenali hanzi" : "Uji kosakata";
  function choose(answer: string) {
    if (chosen) return;
    setChosen(answer); const ok = answer === q.answer;
    setScore(n => n + Number(ok)); reviewWord(q.word.id, ok);
  }
  function next() {
    speech.stop();
    if (index + 1 === questions.length) { setDone(true); saveSession(title, score, questions.length); }
    else { setIndex(index + 1); setChosen(null); }
  }
  if (!q) return <div className="empty-state"><h2>Belum ada kata yang perlu diulang.</h2><p>Pelajari kata baru atau kembali saat jadwal ulasan berikutnya.</p><button className="btn primary" onClick={onClose}>Kembali</button></div>;
  return <section className="study-panel quiz-panel"><div className="section-heading"><div><span className="eyebrow">LATIHAN AKTIF</span><h2>{title}</h2></div><button className="icon-button" aria-label="Tutup latihan" onClick={() => { speech.stop(); onClose(); }}><X /></button></div>
    {done ? <div className="result-screen"><span className="success-orb"><CheckCircle2 size={42} /></span><h2>{score >= questions.length * .8 ? "Hebat, teruskan!" : "Bagus, kamu sudah berlatih!"}</h2><p className="result-score">{score}<span> / {questions.length}</span></p><p>Jawaban benar · {Math.round(score / questions.length * 100)}%</p><p>Kata yang masih sulit akan muncul lebih cepat di sesi ulangi.</p><button className="btn primary" onClick={onClose}>Selesai</button></div> : <>
    <div className="row between subtle"><span>Soal {index + 1} / {questions.length}</span><span>{score} benar</span></div><div className="progress-track"><span style={{ width: `${(index / questions.length) * 100}%` }} /></div>
    {mode === "exam" && <p className="small-note">Evaluasi belajar buatan Lingo10, bukan soal atau simulasi format resmi ujian.</p>}
    <div className="quiz-prompt"><span className="pill muted">{q.mode === "listening" ? "MENDENGAR" : q.mode === "hanzi" ? "MEMBACA" : "KOSAKATA"}</span><h3>{q.mode === "listening" ? "Apa arti kata yang kamu dengar?" : q.mode === "hanzi" ? "Pilih hanzi yang tepat" : "Apa arti kata ini?"}</h3>
    {q.mode === "listening" ? <><button className="listen-orb" aria-label="Putar audio soal" onClick={() => void speech.speak(q.word.hanzi, speechOptionsFromProgress(progress))}><Headphones size={34} /></button><p className="subtle">{speech.loading ? "Menyiapkan suara Mandarin…" : "Tekan untuk mendengar · boleh diulang"}</p>{speech.error && <p className="notice warning" role="status">{speech.error} Pilih latihan kosakata jika audio belum tersedia.</p>}</> : q.mode === "hanzi" ? <p className="meaning-prompt">{q.word.meaning}</p> : <><p className="hanzi question-hanzi" lang="zh-CN">{q.word.hanzi}</p><p className="pinyin">{q.word.pinyin}</p></>}
    </div><div className="answer-grid">{q.choices.map((choice, i) => <button key={choice} disabled={chosen !== null} className={`answer-option ${chosen !== null && choice === q.answer ? "correct" : chosen === choice ? "incorrect" : ""}`} onClick={() => choose(choice)}><span className="option-letter">{"ABCD"[i]}</span><span lang={q.mode === "hanzi" ? "zh-CN" : "id"} className={q.mode === "hanzi" ? "hanzi" : ""}>{choice}</span>{chosen !== null && choice === q.answer && <Check size={20} />}</button>)}</div>
    {chosen !== null && <div className={`feedback-box ${correct ? "positive" : "negative"}`} role="status"><div><strong>{correct ? "对了！ Benar." : "Hampir! Kita ingat lagi, ya."}</strong><p><span lang="zh-CN">{q.word.hanzi}</span> · {q.word.pinyin} · {q.word.meaning}</p><p>{q.word.example.hanzi} — {q.word.example.meaning}</p></div><button className="btn primary" onClick={next}>{index + 1 === questions.length ? "Lihat hasil" : "Soal berikutnya"}</button></div>}
    </>}
  </section>;
}

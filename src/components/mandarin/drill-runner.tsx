"use client";

import { useState } from "react";
import { Check, CheckCircle2, RotateCcw, Volume2, X } from "lucide-react";
import {
  drills,
  type DialogueChoiceDrill,
  type FillBlankDrill,
  type SentenceOrderDrill,
  type TrueFalseDrill,
} from "@/content/mandarin";
import { shuffle } from "@/lib/mandarin/exercises";
import {
  saveSession,
  speechOptionsFromProgress,
  todayKey,
  updateProgress,
  useProgress,
} from "@/lib/mandarin/progress";
import { useMandarinSpeech } from "@/lib/mandarin/speech";

export type DrillMode = "fillBlank" | "sentenceOrder" | "comprehension";

type ComprehensionItem =
  | { kind: "tf"; item: TrueFalseDrill }
  | { kind: "dc"; item: DialogueChoiceDrill; shuffledChoices: string[] };

interface DrillRunnerProps {
  mode: DrillMode;
  count?: number;
  onClose: () => void;
}

export function DrillRunner({ mode, count = 10, onClose }: DrillRunnerProps) {
  const { progress } = useProgress();
  const speech = useMandarinSpeech();

  const [fillItems] = useState<Array<FillBlankDrill & { shuffledChoices: string[] }>>(
    () =>
      mode === "fillBlank"
        ? shuffle(drills.fillBlank)
            .slice(0, count)
            .map((item) => ({ ...item, shuffledChoices: shuffle(item.choices) }))
        : [],
  );

  const [orderItems] = useState<
    Array<SentenceOrderDrill & { shuffledTokens: Array<{ id: number; text: string }> }>
  >(() =>
    mode === "sentenceOrder"
      ? shuffle(drills.sentenceOrder)
          .slice(0, count)
          .map((item) => ({
            ...item,
            shuffledTokens: shuffle(
              item.tokens.map((text, idx) => ({ id: idx, text })),
            ),
          }))
      : [],
  );

  const [compItems] = useState<ComprehensionItem[]>(() => {
    if (mode !== "comprehension") return [];
    const half = Math.ceil(count / 2);
    const tfs: ComprehensionItem[] = shuffle(drills.trueFalse)
      .slice(0, half)
      .map((item) => ({ kind: "tf", item }));
    const dcs: ComprehensionItem[] = shuffle(drills.dialogueChoice)
      .slice(0, count - half)
      .map((item) => ({
        kind: "dc",
        item,
        shuffledChoices: shuffle(item.choices),
      }));
    return shuffle([...tfs, ...dcs]);
  });

  const total =
    mode === "fillBlank"
      ? fillItems.length
      : mode === "sentenceOrder"
        ? orderItems.length
        : compItems.length;

  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  // Per-question answer state
  const [chosen, setChosen] = useState<string | null>(null);
  const [pickedTokenIds, setPickedTokenIds] = useState<number[]>([]);
  const [orderSubmitted, setOrderSubmitted] = useState(false);

  const title =
    mode === "fillBlank"
      ? "Isi Rumpang Kalimat HSK 1"
      : mode === "sentenceOrder"
        ? "Susun Kalimat HSK 1"
        : "Pemahaman Bacaan & Dialog HSK 1";

  const recordAnswer = (isCorrect: boolean) => {
    if (isCorrect) setScore((s) => s + 1);
    updateProgress((p) => ({
      ...p,
      xp: p.xp + (isCorrect ? 12 : 3),
      activities: {
        ...p.activities,
        [todayKey()]: (p.activities[todayKey()] ?? 0) + 1,
      },
    }));
  };

  const advance = () => {
    speech.stop();
    if (index + 1 >= total) {
      setDone(true);
      saveSession(title, score, total);
    } else {
      setIndex((i) => i + 1);
      setChosen(null);
      setPickedTokenIds([]);
      setOrderSubmitted(false);
    }
  };

  const speakText = (text: string) => {
    void speech.speak(text, speechOptionsFromProgress(progress));
  };

  if (done) {
    return (
      <section className="study-panel quiz-panel">
        <div className="section-heading">
          <div>
            <span className="eyebrow">LATIHAN FORMAT HSK 1</span>
            <h2>{title}</h2>
          </div>
          <button
            className="icon-button"
            aria-label="Tutup latihan"
            onClick={onClose}
          >
            <X />
          </button>
        </div>
        <div className="result-screen">
          <span className="success-orb">
            <CheckCircle2 size={42} />
          </span>
          <h2>
            {score >= total * 0.8
              ? "做得好！Sangat mantap!"
              : "Bagus, terus berlatih!"}
          </h2>
          <p className="result-score">
            {score}
            <span> / {total}</span>
          </p>
          <p>
            Akurasi {Math.round((score / Math.max(1, total)) * 100)}% · XP sudah
            disimpan ke progres harianmu.
          </p>
          <button className="btn primary" onClick={onClose}>
            Kembali ke ruang latihan
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="study-panel quiz-panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">LATIHAN FORMAT HSK 1</span>
          <h2>{title}</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Tutup latihan"
          onClick={() => {
            speech.stop();
            onClose();
          }}
        >
          <X />
        </button>
      </div>

      <div className="row between subtle">
        <span>
          Soal {index + 1} / {total}
        </span>
        <span>{score} benar</span>
      </div>
      <div className="progress-track">
        <span style={{ width: `${(index / Math.max(1, total)) * 100}%` }} />
      </div>

      {/* MODE 1: Fill-in-the-Blank */}
      {mode === "fillBlank" && fillItems[index] && (() => {
        const q = fillItems[index];
        const fullSentence = q.sentence.replace("___", q.answer);
        const isCorrect = chosen === q.answer;
        return (
          <>
            <div className="quiz-prompt">
              <span className="pill muted">ISI RUMPANG · TATA BAHASA</span>
              <h3>Pilih kata HSK 1 yang tepat untuk melengkapi kalimat:</h3>
              <p className="hanzi drill-sentence" lang="zh-CN">
                {chosen ? fullSentence : q.sentence}
              </p>
              <p className="pinyin">{q.pinyin}</p>
              <p className="subtle" style={{ marginTop: 8 }}>
                “{q.meaning}”
              </p>
            </div>
            <div className="answer-grid">
              {q.shuffledChoices.map((choice, i) => (
                <button
                  key={choice}
                  type="button"
                  disabled={chosen !== null}
                  className={`answer-option ${
                    chosen !== null && choice === q.answer
                      ? "correct"
                      : chosen === choice
                        ? "incorrect"
                        : ""
                  }`}
                  onClick={() => {
                    setChosen(choice);
                    recordAnswer(choice === q.answer);
                  }}
                >
                  <span className="option-letter">{"ABCD"[i]}</span>
                  <span lang="zh-CN" className="hanzi">
                    {choice}
                  </span>
                  {chosen !== null && choice === q.answer && <Check size={20} />}
                </button>
              ))}
            </div>
            {chosen !== null && (
              <div
                className={`feedback-box ${isCorrect ? "positive" : "negative"}`}
                role="status"
              >
                <div>
                  <strong>
                    {isCorrect ? "对了！Benar." : `Jawaban tepat: ${q.answer}`}
                  </strong>
                  <p>{q.explanation}</p>
                  <button
                    type="button"
                    className="btn secondary"
                    style={{ marginTop: 10, minHeight: 38 }}
                    onClick={() => speakText(fullSentence)}
                  >
                    <Volume2 size={16} />
                    Dengarkan kalimat lengkap
                  </button>
                </div>
                <button className="btn primary" onClick={advance}>
                  {index + 1 === total ? "Lihat hasil" : "Soal berikutnya"}
                </button>
              </div>
            )}
          </>
        );
      })()}

      {/* MODE 2: Sentence Builder / Word Ordering */}
      {mode === "sentenceOrder" && orderItems[index] && (() => {
        const q = orderItems[index];
        const builtTokens = pickedTokenIds
          .map((id) => q.shuffledTokens.find((t) => t.id === id))
          .filter((t): t is { id: number; text: string } => Boolean(t));
        const builtSentence = builtTokens.map((t) => t.text).join("");
        const isCorrect = builtSentence === q.answer;

        return (
          <>
            <div className="quiz-prompt">
              <span className="pill muted">SUSUN KALIMAT · URUTAN KATA</span>
              <h3>Susun potongan kata menjadi kalimat Mandarin yang tepat:</h3>
              <p className="meaning-prompt" style={{ fontSize: 20, margin: "14px 0" }}>
                “{q.meaning}”
              </p>
              <p className="subtle">{q.hint}</p>
            </div>

            <div className="sentence-dropzone" aria-label="Susunan kalimatmu">
              {builtTokens.length === 0 ? (
                <span className="subtle">
                  Ketuk kata-kata di bawah secara berurutan…
                </span>
              ) : (
                builtTokens.map((tok) => (
                  <button
                    key={tok.id}
                    type="button"
                    disabled={orderSubmitted}
                    className="word-token picked hanzi"
                    lang="zh-CN"
                    onClick={() =>
                      setPickedTokenIds((prev) =>
                        prev.filter((id) => id !== tok.id),
                      )
                    }
                  >
                    {tok.text}
                  </button>
                ))
              )}
            </div>

            <div className="sentence-token-bank">
              {q.shuffledTokens.map((tok) => {
                const used = pickedTokenIds.includes(tok.id);
                return (
                  <button
                    key={tok.id}
                    type="button"
                    disabled={used || orderSubmitted}
                    className={`word-token hanzi ${used ? "used" : ""}`}
                    lang="zh-CN"
                    onClick={() =>
                      setPickedTokenIds((prev) => [...prev, tok.id])
                    }
                  >
                    {tok.text}
                  </button>
                );
              })}
            </div>

            {!orderSubmitted && (
              <div className="row" style={{ justifyContent: "center", marginTop: 18 }}>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={pickedTokenIds.length === 0}
                  onClick={() => setPickedTokenIds([])}
                >
                  <RotateCcw size={16} />
                  Ulangi susunan
                </button>
                <button
                  type="button"
                  className="btn primary"
                  disabled={pickedTokenIds.length !== q.tokens.length}
                  onClick={() => {
                    setOrderSubmitted(true);
                    recordAnswer(builtSentence === q.answer);
                  }}
                >
                  Periksa kalimat
                </button>
              </div>
            )}

            {orderSubmitted && (
              <div
                className={`feedback-box ${isCorrect ? "positive" : "negative"}`}
                role="status"
              >
                <div>
                  <strong>
                    {isCorrect ? "太棒了！Susunanmu tepat." : "Urutan yang tepat:"}
                  </strong>
                  <p className="hanzi" lang="zh-CN" style={{ fontSize: 19 }}>
                    {q.answer}
                  </p>
                  <p className="pinyin">{q.pinyin}</p>
                  <button
                    type="button"
                    className="btn secondary"
                    style={{ marginTop: 10, minHeight: 38 }}
                    onClick={() => speakText(q.answer)}
                  >
                    <Volume2 size={16} />
                    Dengarkan pelafalan
                  </button>
                </div>
                <button className="btn primary" onClick={advance}>
                  {index + 1 === total ? "Lihat hasil" : "Soal berikutnya"}
                </button>
              </div>
            )}
          </>
        );
      })()}

      {/* MODE 3: Reading/Listening Comprehension (True/False + Short Dialogue) */}
      {mode === "comprehension" && compItems[index] && (() => {
        const current = compItems[index];

        if (current.kind === "tf") {
          const q = current.item;
          const answerStr = q.answer ? "true" : "false";
          const isCorrect = chosen === answerStr;
          return (
            <>
              <div className="quiz-prompt">
                <span className="pill muted">PEMAHAMAN · BENAR / SALAH</span>
                <h3>Baca atau dengarkan kalimat, lalu cek apakah pernyataan cocok:</h3>
                <div className="comprehension-card">
                  <p className="hanzi drill-sentence" lang="zh-CN">
                    {q.passage}
                  </p>
                  <p className="pinyin">{q.pinyin}</p>
                  <button
                    type="button"
                    className="btn secondary"
                    style={{ marginTop: 12, minHeight: 38 }}
                    onClick={() => speakText(q.passage)}
                  >
                    <Volume2 size={16} />
                    Dengarkan kalimat
                  </button>
                </div>
                <p style={{ marginTop: 16, fontWeight: 700, fontSize: 16 }}>
                  Pernyataan: “{q.statement}”
                </p>
              </div>
              <div className="answer-grid">
                {(
                  [
                    ["true", "✓ Benar (Sesuai)"],
                    ["false", "✕ Salah (Tidak sesuai)"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    disabled={chosen !== null}
                    className={`answer-option ${
                      chosen !== null && val === answerStr
                        ? "correct"
                        : chosen === val
                          ? "incorrect"
                          : ""
                    }`}
                    onClick={() => {
                      setChosen(val);
                      recordAnswer(val === answerStr);
                    }}
                  >
                    <span>{label}</span>
                    {chosen !== null && val === answerStr && <Check size={20} />}
                  </button>
                ))}
              </div>
              {chosen !== null && (
                <div
                  className={`feedback-box ${isCorrect ? "positive" : "negative"}`}
                  role="status"
                >
                  <div>
                    <strong>
                      {isCorrect ? "对了！Tepat sekali." : "Kurang tepat, yuk cek artinya."}
                    </strong>
                    <p>{q.explanation}</p>
                  </div>
                  <button className="btn primary" onClick={advance}>
                    {index + 1 === total ? "Lihat hasil" : "Soal berikutnya"}
                  </button>
                </div>
              )}
            </>
          );
        }

        const q = current.item;
        const isCorrect = chosen === q.answer;
        return (
          <>
            <div className="quiz-prompt">
              <span className="pill muted">DIALOG SINGKAT · PILIH BALASAN</span>
              <h3>Dengarkan atau baca ucapan lawan bicara, lalu pilih balasan yang paling nyambung:</h3>
              <div className="comprehension-card">
                <p className="hanzi drill-sentence" lang="zh-CN">
                  {q.prompt}
                </p>
                <p className="pinyin">{q.promptPinyin}</p>
                <button
                  type="button"
                  className="btn secondary"
                  style={{ marginTop: 12, minHeight: 38 }}
                  onClick={() => speakText(q.prompt)}
                >
                  <Volume2 size={16} />
                  Dengarkan pertanyaan
                </button>
              </div>
            </div>
            <div className="answer-grid">
              {current.shuffledChoices.map((choice, i) => (
                <button
                  key={choice}
                  type="button"
                  disabled={chosen !== null}
                  className={`answer-option ${
                    chosen !== null && choice === q.answer
                      ? "correct"
                      : chosen === choice
                        ? "incorrect"
                        : ""
                  }`}
                  onClick={() => {
                    setChosen(choice);
                    recordAnswer(choice === q.answer);
                  }}
                >
                  <span className="option-letter">{"ABCD"[i]}</span>
                  <span lang="zh-CN" className="hanzi">
                    {choice}
                  </span>
                  {chosen !== null && choice === q.answer && <Check size={20} />}
                </button>
              ))}
            </div>
            {chosen !== null && (
              <div
                className={`feedback-box ${isCorrect ? "positive" : "negative"}`}
                role="status"
              >
                <div>
                  <strong>
                    {isCorrect ? "对了！Balasan sangat tepat." : `Balasan tepat: ${q.answer}`}
                  </strong>
                  <p>Arti pertanyaan: “{q.promptMeaning}”</p>
                  <p>{q.explanation}</p>
                </div>
                <button className="btn primary" onClick={advance}>
                  {index + 1 === total ? "Lihat hasil" : "Soal berikutnya"}
                </button>
              </div>
            )}
          </>
        );
      })()}
    </section>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import HanziWriter from "hanzi-writer";
import {
  CheckCircle2,
  ChevronDown,
  PenTool,
  Play,
  RotateCcw,
  Search,
  Sparkles,
} from "lucide-react";
import {
  characters,
  units,
  vocabulary,
  type HanziCharacter,
} from "@/content/mandarin";
import { SoundButton } from "@/components/mandarin/study";
import { todayKey, updateProgress, useProgress } from "@/lib/mandarin/progress";

function fold(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

export function HanziStudio() {
  const { progress } = useProgress();
  const [selectedChar, setSelectedChar] = useState<string>("你");
  const [search, setSearch] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [strokeBucket, setStrokeBucket] = useState<"all" | "easy" | "mid" | "hard">("all");
  const [quizActive, setQuizActive] = useState(false);
  const [quizStatus, setQuizStatus] = useState<string>("");
  const [practicedChars, setPracticedChars] = useState<string[]>([]);

  const writerHostRef = useRef<HTMLDivElement | null>(null);
  const writerRef = useRef<HanziWriter | null>(null);

  const active = useMemo<HanziCharacter>(
    () => characters.find((c) => c.char === selectedChar) ?? characters[0],
    [selectedChar],
  );

  const relatedWords = useMemo(() => {
    const idSet = new Set(active.wordIds);
    return vocabulary.filter((v) => idSet.has(v.id));
  }, [active]);

  const filteredChars = useMemo(() => {
    const q = fold(search.trim());
    return characters.filter((c) => {
      if (unitFilter && c.unitId !== unitFilter) return false;
      if (strokeBucket === "easy" && c.strokeCount > 4) return false;
      if (strokeBucket === "mid" && (c.strokeCount < 5 || c.strokeCount > 8))
        return false;
      if (strokeBucket === "hard" && c.strokeCount < 9) return false;
      if (!q) return true;
      return fold(
        `${c.char} ${c.pinyin} ${c.meaning} ${c.radical} ${c.radicalName}`,
      ).includes(q);
    });
  }, [search, strokeBucket, unitFilter]);

  useEffect(() => {
    const host = writerHostRef.current;
    if (!host) return;
    host.innerHTML = "";
    writerRef.current = null;

    let cancelled = false;
    const codepoint = active.codepoint;

    const writer = HanziWriter.create(host, active.char, {
      width: 220,
      height: 220,
      padding: 14,
      showOutline: true,
      showCharacter: true,
      strokeColor: "#20352d",
      outlineColor: "#d5e4da",
      radicalColor: "#2d795b",
      highlightColor: "#549e7b",
      drawingColor: "#246c51",
      drawingWidth: 16,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 220,
      charDataLoader: async () => {
        const res = await fetch(`/data/hanzi/${codepoint}.json`);
        if (!res.ok) throw new Error("Gagal memuat data guratan.");
        return res.json();
      },
    });

    if (!cancelled) {
      writerRef.current = writer;
    }

    return () => {
      cancelled = true;
      writerRef.current = null;
      host.innerHTML = "";
    };
  }, [active.char, active.codepoint]);

  const handleAnimate = () => {
    const writer = writerRef.current;
    if (!writer) return;
    setQuizActive(false);
    setQuizStatus("");
    writer.cancelQuiz();
    writer.showCharacter();
    void writer.animateCharacter();
  };

  const handleStartQuiz = () => {
    const writer = writerRef.current;
    if (!writer) return;
    setQuizActive(true);
    setQuizStatus("Tarik setiap guratan mengikuti urutan yang benar (hijau = radikal).");
    writer.quiz({
      showHintAfterMisses: 2,
      highlightOnComplete: true,
      onMistake: () => {
        setQuizStatus("Hampir! Coba perhatikan arah & urutan guratan — 2x salah akan muncul petunjuk.");
      },
      onCorrectStroke: (data) => {
        setQuizStatus(
          data.strokesRemaining > 0
            ? `Benar! Sisa ${data.strokesRemaining} guratan lagi.`
            : "Sempurna!",
        );
      },
      onComplete: (summary) => {
        setQuizActive(false);
        setQuizStatus(
          `Selesai! Karakter ${active.char} berhasil ditulis (${summary.totalMistakes} kesalahan) · +10 XP!`,
        );
        setPracticedChars((prev) =>
          prev.includes(active.char) ? prev : [...prev, active.char],
        );
        updateProgress((p) => ({
          ...p,
          xp: p.xp + 10,
          activities: {
            ...p.activities,
            [todayKey()]: (p.activities[todayKey()] ?? 0) + 1,
          },
        }));
      },
    });
  };

  const handleSelectChar = (ch: string) => {
    setSelectedChar(ch);
    setQuizActive(false);
    setQuizStatus("");
  };

  const learnedCharSet = useMemo(() => {
    const set = new Set<string>(practicedChars);
    for (const v of vocabulary) {
      if (progress.reviews[v.id]) {
        for (const ch of v.hanzi) {
          if (/\p{Script=Han}/u.test(ch)) set.add(ch);
        }
      }
    }
    return set;
  }, [practicedChars, progress.reviews]);

  const activeUnitTitle =
    units.find((u) => u.id === active.unitId)?.title ?? active.unitId;

  return (
    <>
      <div className="page-intro">
        <p className="eyebrow">AKSARA HANZI · HSK 1 (3.0)</p>
        <h1>Kenali & tulis {characters.length} Hanzi HSK 1.</h1>
        <p>
          Semua karakter Hanzi unik yang muncul dalam 300 kosakata HSK 1, lengkap dengan animasi
          urutan guratan lokal, radikal, dan kanvas latihan tulis langsung.
        </p>
      </div>

      <section className="hanzi-workbench">
        <div className="hanzi-stage-card">
          <div className="row between wrap">
            <span className="pill green">
              {active.strokeCount} GURATAN · {activeUnitTitle}
            </span>
            <SoundButton
              text={active.char}
              label={`Dengarkan ${active.char}`}
            />
          </div>

          <div className="hanzi-grid-frame" aria-label={`Kanvas guratan ${active.char}`}>
            <svg
              className="hanzi-mizige"
              viewBox="0 0 220 220"
              aria-hidden="true"
            >
              <line x1="110" y1="0" x2="110" y2="220" stroke="#e4ece6" strokeDasharray="5 5" />
              <line x1="0" y1="110" x2="220" y2="110" stroke="#e4ece6" strokeDasharray="5 5" />
              <line x1="0" y1="0" x2="220" y2="220" stroke="#eef4ef" strokeDasharray="4 6" />
              <line x1="220" y1="0" x2="0" y2="220" stroke="#eef4ef" strokeDasharray="4 6" />
            </svg>
            <div ref={writerHostRef} className="hanzi-writer-host" />
          </div>

          <div className="row wrap" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn secondary"
              onClick={handleAnimate}
            >
              <Play size={16} />
              Animasi guratan
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={handleStartQuiz}
            >
              {quizActive ? <RotateCcw size={16} /> : <PenTool size={16} />}
              {quizActive ? "Ulangi tulis" : "Latihan tulis (+10 XP)"}
            </button>
          </div>

          {quizStatus && (
            <p className="notice" role="status" style={{ marginBottom: 0 }}>
              <Sparkles size={14} style={{ display: "inline", marginRight: 6 }} />
              {quizStatus}
            </p>
          )}
        </div>

        <div className="hanzi-detail-card">
          <div className="row between">
            <div>
              <h2 className="hanzi" lang="zh-CN" style={{ fontSize: 44 }}>
                {active.char}
              </h2>
              <p className="pinyin" style={{ fontSize: 18, fontWeight: 700 }}>
                {active.pinyin}
              </p>
            </div>
            {learnedCharSet.has(active.char) && (
              <span className="pill green">
                <CheckCircle2 size={13} />
                &nbsp;Sudah dikenal
              </span>
            )}
          </div>

          <p style={{ fontWeight: 700, fontSize: 16, marginTop: 10 }}>
            {active.meaning}
          </p>

          <div className="hanzi-meta-grid">
            <div>
              <span>Radikal</span>
              <strong className="hanzi" lang="zh-CN">
                {active.radical}
              </strong>
              <small>{active.radicalName}</small>
            </div>
            <div>
              <span>Jumlah Guratan</span>
              <strong>{active.strokeCount}</strong>
              <small>urutan standar</small>
            </div>
            <div>
              <span>Struktur</span>
              <strong className="hanzi">
                {active.decomposition === "？" || active.decomposition === "?"
                  ? "Tunggal"
                  : active.decomposition}
              </strong>
              <small>
                {active.decomposition === "？" || active.decomposition === "?"
                  ? "karakter dasar utuh"
                  : "komponen karakter"}
              </small>
            </div>
          </div>

          <div className="hanzi-related">
            <h3>Dipakai di {relatedWords.length} kosakata HSK 1</h3>
            <div className="hanzi-related-list">
              {relatedWords.map((word) => (
                <div key={word.id} className="hanzi-related-item">
                  <div>
                    <strong className="hanzi" lang="zh-CN">
                      {word.hanzi}
                    </strong>{" "}
                    <span className="pinyin">{word.pinyin}</span>
                    <small>{word.meaning}</small>
                  </div>
                  <SoundButton
                    text={word.hanzi}
                    label={`Dengarkan ${word.hanzi}`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <h2>Daftar lengkap {characters.length} Hanzi HSK 1</h2>
          <p>
            {learnedCharSet.size} dari {characters.length} karakter sudah kamu temui lewat kosakata
            atau latihan tulis.
          </p>
        </div>
      </div>

      <div className="vocab-toolbar">
        <label className="search-field">
          <Search size={19} />
          <input
            aria-label="Cari karakter Hanzi"
            placeholder="Cari hanzi, pinyin, arti, atau radikal…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="select-field">
          <select
            aria-label="Filter unit Hanzi"
            value={unitFilter}
            onChange={(e) => setUnitFilter(e.target.value)}
          >
            <option value="">Semua unit</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.title}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
      </div>

      <div className="filter-row">
        {(
          [
            ["all", "Semua guratan"],
            ["easy", "Ringan (1–4)"],
            ["mid", "Sedang (5–8)"],
            ["hard", "Kompleks (9+)"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`filter-chip ${strokeBucket === key ? "selected" : ""}`}
            onClick={() => setStrokeBucket(key)}
          >
            {label}
          </button>
        ))}
        <span className="subtle">{filteredChars.length} karakter</span>
      </div>

      <div className="hanzi-picker-grid">
        {filteredChars.map((item) => {
          const isSelected = item.char === active.char;
          const isKnown = learnedCharSet.has(item.char);
          return (
            <button
              key={item.codepoint}
              type="button"
              aria-pressed={isSelected}
              className={`hanzi-tile ${isSelected ? "selected" : ""} ${isKnown ? "known" : ""}`}
              onClick={() => handleSelectChar(item.char)}
            >
              <strong className="hanzi" lang="zh-CN">
                {item.char}
              </strong>
              <span className="pinyin">{item.pinyin}</span>
              <small>{item.strokeCount}g</small>
            </button>
          );
        })}
      </div>
    </>
  );
}

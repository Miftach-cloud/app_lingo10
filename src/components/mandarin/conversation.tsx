"use client";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, MessageCircle, Mic, RotateCcw, Volume2 } from "lucide-react";
import { dialogues, type Dialogue } from "@/content/mandarin";
import { LiveAvatar } from "./live-avatar";
import { SpeakingPractice } from "./speaking-practice";
import { useMandarinSpeech } from "@/lib/mandarin/speech";
import { getPersona } from "@/lib/mandarin/personas";
import { saveSession, speechOptionsFromProgress, todayKey, updateProgress, useProgress } from "@/lib/mandarin/progress";

export function Conversation() {
  const { progress } = useProgress();
  const [selected, setSelected] = useState(dialogues[0].id);
  const [round, setRound] = useState(0);
  const dialogue = dialogues.find(d => d.id === selected) ?? dialogues[0];
  return <><div className="page-intro"><p className="eyebrow">DARI SATU KATA JADI PERCAKAPAN</p><h1>Ngobrol bareng {progress.pet.name}.</h1><p>Dengarkan {progress.pet.name}, lalu ambil giliranmu. {dialogues.length} dialog terpandu untuk situasi sehari-hari.</p></div>
    <div className="review-banner"><div><span className="pill green">RUANG SUARA REAL-TIME</span><h2>Mau latihan ngobrol suara bebas bareng {progress.pet.name}?</h2><p>Masuk ke Ruang Suara untuk berbicara langsung dua arah, lihat kartu frasa HSK 1 otomatis, dan latih 20 unit kosakata.</p></div><Link className="btn dark" href="/live"><Mic size={17} />Buka Ruang Suara</Link></div>
    <div className="conversation-layout"><aside className="dialogue-picker"><h2>Pilih situasi</h2>{dialogues.map((d, i) => <button key={d.id} className={`dialogue-option ${selected === d.id ? "selected" : ""}`} aria-pressed={selected === d.id} onClick={() => { setSelected(d.id); setRound(0); }}>{String(i + 1).padStart(2, "0")} · {d.title}</button>)}</aside><DialogueRoom key={`${selected}-${round}`} dialogue={dialogue} restart={() => setRound(n => n + 1)} /></div>
    <p className="notice">Mode ini menggunakan dialog terkurasi, bukan percakapan AI bebas. Kamu bisa melatih suara, membaca pinyin, atau mengetik jawaban. Beberapa kata dalam contoh merupakan konteks tambahan di luar daftar inti HSK 1.</p>
  </>;
}

function DialogueRoom({ dialogue, restart }: { dialogue: Dialogue; restart: () => void }) {
  const { progress } = useProgress();
  const speech = useMandarinSpeech();
  const [turn, setTurn] = useState(0);
  const [matched, setMatched] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);
  const expected = dialogue.lines[turn + 1];
  const total = Math.floor(dialogue.lines.length / 2);
  const persona = getPersona(progress.pet.personality);
  const personaBadge = progress.pet.personality === "custom" && progress.pet.customLabel.trim() ? progress.pet.customLabel.trim() : persona.label;
  const say = (text: string) => void speech.speak(text, speechOptionsFromProgress(progress));
  function handleMatch() {
    if (matched) return;
    setMatched(true); setScore(s => s + 1);
    updateProgress(p => ({ ...p, xp: p.xp + 15, activities: { ...p.activities, [todayKey()]: (p.activities[todayKey()] ?? 0) + 1 } }));
  }
  function next() {
    speech.stop();
    if (turn + 2 >= dialogue.lines.length) { setDone(true); saveSession(`Dialog: ${dialogue.title}`, score, total); }
    else { setTurn(t => t + 2); setMatched(false); }
  }
  return <section className="dialogue-room"><div className="room-pet"><LiveAvatar pet={progress.pet} talking={speech.speaking} happy={matched || done} className="room-avatar" /><span className="pill green"><MessageCircle size={12} />&nbsp; {progress.pet.name} · {persona.emoji} {personaBadge}</span></div><h2>{dialogue.title}</h2><p className="conversation-subtitle">{done ? "Percakapan selesai. Satu langkah lebih percaya diri!" : `Giliran ${Math.floor(turn / 2) + 1} dari ${total} · ${progress.pet.name} sebagai ${dialogue.lines[0].speaker}`}</p>
    <div className="chat-lines">{dialogue.lines.slice(0, done ? undefined : turn + 1).map((line, i) => <div key={i} className={`chat-line ${i % 2 ? "user" : ""}`}><span className="speaker-label">{i % 2 ? "KAMU · CONTOH JAWABAN" : progress.pet.name.toUpperCase()}</span><p lang="zh-CN" className="hanzi">{line.hanzi}</p><p className="pinyin">{line.pinyin}</p><p>{line.meaning}</p><button className="icon-button" aria-label={`Dengarkan ${line.hanzi}`} onClick={() => say(line.hanzi)}><Volume2 size={18} /></button></div>)}</div>
    {speech.error && <p className="notice warning" role="status">{speech.error}</p>}
    {done ? <div className="result-screen"><CheckCircle2 size={38} /><h2>做得好！Bagus sekali.</h2><p>{score} dari {total} jawaban cocok dengan teks latihan. Kamu bisa mengulang untuk lebih lancar.</p><button className="btn primary" onClick={restart}><RotateCcw size={17} />Ulangi percakapan</button></div> : expected && <><button className="btn secondary" onClick={() => speech.speaking ? speech.stop() : say(dialogue.lines[turn].hanzi)}><Volume2 size={18} />{speech.loading ? "Menyiapkan suara…" : speech.speaking ? "Hentikan suara" : `Dengarkan ${progress.pet.name}`}</button><SpeakingPractice key={turn} text={expected.hanzi} pinyin={expected.pinyin} meaning={expected.meaning} onMatch={handleMatch} /><div className="dialogue-step-controls"><button className={`btn ${matched ? "primary" : "secondary"}`} onClick={next}>{matched ? turn + 2 >= dialogue.lines.length ? "Selesaikan dialog" : "Giliran berikutnya" : "Lewati, lihat contoh jawaban"}</button></div><p className="chat-notice">Kecocokan teks membantu berlatih mengingat kalimat. Hasil ini tidak menilai akurasi nada atau pelafalan.</p></>}
  </section>;
}

"use client";

import "./hsk1-extras.css";
import Link from "next/link";
import { useRef, useState } from "react";
import { BookOpen, BookMarked, ChartNoAxesCombined, Check, ChevronDown, CircleHelp, Download, FileCheck2, Flame, GraduationCap, Headphones, Home, Languages, Leaf, ListOrdered, Menu, MessageCircle, Mic, Palette, PenTool, Search, Settings2, Sparkles, Star, Target, Trophy, Upload, Volume2, X } from "lucide-react";
import { characters, drills, grammar, pronunciation, units, vocabulary, type Unit, type Vocabulary } from "@/content/mandarin";
import { PetAvatar, type PetAppearance } from "@/components/mandarin/pet-avatar";
import { Lesson, Quiz, SoundButton, WordCard } from "@/components/mandarin/study";
import { Conversation } from "@/components/mandarin/conversation";
import { HanziStudio } from "@/components/mandarin/hanzi-studio";
import { DrillRunner, type DrillMode } from "@/components/mandarin/drill-runner";
import { useMandarinSpeech } from "@/lib/mandarin/speech";
import { getPersona, MANDARIN_FEMALE_VOICES, PET_PERSONALITY_LIST, resolveGreetingText, type PetPersonality } from "@/lib/mandarin/personas";
import { importProgress, resetProgress, speechOptionsFromProgress, streak, todayKey, updateProgress, useProgress, useClock } from "@/lib/mandarin/progress";
import type { ExerciseMode } from "@/lib/mandarin/exercises";

export type View = "home" | "learn" | "vocabulary" | "hanzi" | "practice" | "grammar" | "conversation" | "live" | "pet" | "progress" | "sources";
const navigation = [
  { view: "home", label: "Beranda", href: "/", icon: Home },
  { view: "learn", label: "Jalur belajar", href: "/learn", icon: GraduationCap },
  { view: "vocabulary", label: "Kosakata", href: "/vocabulary", icon: BookOpen },
  { view: "hanzi", label: "Hanzi (248)", href: "/hanzi", icon: PenTool },
  { view: "practice", label: "Latihan", href: "/practice", icon: Headphones },
  { view: "grammar", label: "Tata bahasa", href: "/grammar", icon: Languages },
  { view: "conversation", label: "Ngobrol", href: "/conversation", icon: MessageCircle },
  { view: "live", label: "Live Call", href: "/live", icon: Mic },
  { view: "pet", label: "Pet-ku", href: "/pet", icon: Palette },
  { view: "progress", label: "Progres", href: "/progress", icon: ChartNoAxesCombined },
] as const;
const unitSymbols = ["你好", "我", "家", "一", "人", "日", "吃", "茶", "学", "去", "买", "好", "天", "在", "有", "看", "会", "请", "这", "爱"];
function percent(learned: number, total: number) { return total ? Math.round(learned / total * 100) : 0; }
function fold(text: string) { return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }

export function MandarinApp({ view = "home" }: { view?: View }) {
  const { progress, storageError } = useProgress();
  const now = useClock();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [lesson, setLesson] = useState<Unit | null>(null);
  const [quiz, setQuiz] = useState<{ pool: Vocabulary[]; mode: ExerciseMode; count: number } | null>(null);
  const [activeDrill, setActiveDrill] = useState<{ mode: DrillMode; count: number } | null>(null);
  const speech = useMandarinSpeech();
  const known = vocabulary.filter(v => progress.reviews[v.id]).length;
  const mastered = vocabulary.filter(v => (progress.reviews[v.id]?.box ?? 0) >= 3).length;
  const dailyCount = progress.activities[todayKey(new Date(now))] ?? 0;
  const currentStreak = streak(progress.activities, new Date(now));
  const due = vocabulary.filter(v => progress.reviews[v.id]?.due <= now);
  const nextUnit = units.find(u => vocabulary.some(v => v.unitId === u.id && !progress.reviews[v.id])) ?? units[0];
  const currentTitle = navigation.find(item => item.view === view)?.label ?? "Sumber materi";
  const startQuiz = (pool: Vocabulary[] = vocabulary, mode: ExerciseMode = "meaning", count = 10) => { setLesson(null); setActiveDrill(null); setQuiz({ pool, mode, count }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const startDrill = (mode: DrillMode, count = 10) => { setLesson(null); setQuiz(null); setActiveDrill({ mode, count }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const startLesson = (unit: Unit) => { setQuiz(null); setActiveDrill(null); setLesson(unit); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const persona = getPersona(progress.pet.personality);
  const personaLabel = progress.pet.personality === "custom" && progress.pet.customLabel.trim() ? progress.pet.customLabel.trim() : persona.label;
  const companionSubtitle = progress.pet.personality === "custom" && progress.pet.customStyle.trim() ? progress.pet.customStyle.trim() : persona.companionBody;
  const heroBubbleSub = progress.pet.personality === "custom" && progress.pet.customStyle.trim() ? progress.pet.customStyle.trim() : persona.heroBubbleSub;
  const speakGreeting = () => speech.speaking ? speech.stop() : void speech.speak(resolveGreetingText(progress.pet), speechOptionsFromProgress(progress));
  return <div className="mandarin-shell">
    <a className="skip-link" href="#main-content">Lewati ke konten</a>
    <aside className={`sidebar ${mobileMenu ? "open" : ""}`}>
      <Link href="/" className="brand"><span className="brand-symbol hanzi">语</span><span>lingo<span className="brand-ten">10</span><small>MANDARIN, SEDIKIT SETIAP HARI.</small></span></Link>
      <button className="mobile-close icon-button" aria-label="Tutup navigasi" onClick={() => setMobileMenu(false)}><X /></button>
      <div className="course-switch"><span className="flag-cn">中</span><div><strong>Bahasa Mandarin</strong><span>HSK 1 · Standar 3.0</span></div><ChevronDown size={16} /></div>
      <p className="nav-label">RUANG BELAJARMU</p>
      <nav aria-label="Navigasi utama">{navigation.map((item, i) => <Link key={item.view} href={item.href} aria-current={view === item.view ? "page" : undefined} className={`nav-link ${view === item.view ? "active" : ""} ${i === 8 ? "nav-divider" : ""}`}><item.icon size={20} /><span>{item.label}</span>{item.view === "live" && <span className="new-badge">LIVE</span>}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="daily-promise"><Leaf size={22} /><strong>Sedikit, tapi konsisten.</strong><p>Sepuluh menit hari ini adalah langkah besar untuk besok.</p></div><Link className="source-link" href="/sources"><CircleHelp size={17} />Sumber & tentang materi</Link><div className="profile-local"><span className="profile-avatar">K</span><div><strong>Pelajar Mandarin</strong><small>Progres di perangkat ini</small></div><span className="online-dot" title="Mode belajar lokal" /></div></div>
    </aside>
    {mobileMenu && <button className="menu-backdrop" aria-label="Tutup menu" onClick={() => setMobileMenu(false)} />}
    <div className="app-body"><header className="topbar"><div className="row"><button className="mobile-menu icon-button" aria-label="Buka navigasi" onClick={() => setMobileMenu(true)}><Menu /></button><span className="breadcrumb">Ruang belajar <span>/</span> <strong>{currentTitle}</strong></span></div><div className="topbar-meta"><span className="streak-pill"><Flame size={18} />{currentStreak} <span>hari</span></span><span className="xp-pill"><Sparkles size={17} />{progress.xp} XP</span><span className="locale-pill"><i />ID</span></div></header>
    <div className={`workspace ${view === "pet" || view === "conversation" || view === "hanzi" ? "wide-view" : ""}`}>
      <main id="main-content" className="main-column">
        {storageError && <div role="alert" className="notice warning">{storageError}</div>}
        {activeDrill ? <DrillRunner key={`${activeDrill.mode}-${activeDrill.count}`} mode={activeDrill.mode} count={activeDrill.count} onClose={() => setActiveDrill(null)} /> : quiz ? <Quiz {...quiz} onClose={() => setQuiz(null)} /> : lesson ? <Lesson key={lesson.id} unit={lesson} onClose={() => setLesson(null)} onQuiz={pool => startQuiz(pool)} /> : <>
        {view === "home" && <>
          <div className="page-intro"><div><p className="eyebrow">SELAMAT DATANG DI LINGO10</p><h1>Mandarin dimulai dari <span className="hanzi greeting-inline">你好</span><span className="wave"> ✨</span></h1><p>Belajar pelan-pelan, berani ngobrol. {progress.pet.name} menemanimu.</p></div></div>
          <section className="hero-card"><div className="hero-copy"><span className="hero-label"><span className="tiny-orb" /> PERJALANAN HSK 1 · 3.0</span><h2>Satu hari.<br />Satu langkah <span>lebih dekat.</span></h2><p>{vocabulary.length} kosakata, percakapan sehari-hari, dan teman kecil yang selalu menyemangatimu.</p><button className="btn dark" onClick={() => startLesson(nextUnit)}><BookOpen size={18} />{known ? "Lanjutkan belajarku" : "Mulai belajar sekarang"}</button><div className="hero-footnote"><Check size={15} />Mulai dari nol <span>·</span> Penjelasan bahasa Indonesia</div></div><div className="hero-illustration"><span className="floating-hanzi first">你</span><span className="floating-hanzi second">好</span><span className="hero-spark spark-a">✦</span><span className="hero-spark spark-b">✧</span><div className="pet-bubble">{persona.heroBubbleHanzi(progress.pet.name)}<small>{heroBubbleSub}</small></div><PetAvatar pet={progress.pet} talking={speech.speaking} happy className="hero-pet" /><button className="hero-sound" onClick={speakGreeting} aria-label="Dengarkan sapaan pet"><Volume2 size={18} /></button></div></section>
          {speech.error && <p role="status" className="notice warning">{speech.error}</p>}
          <div className="stats-grid"><Stat icon={<BookOpen />} value={`${known} / ${vocabulary.length}`} label="Kosakata dipelajari" color="mint" /><Stat icon={<Flame />} value={`${currentStreak} hari`} label="Belajar berturut-turut" color="peach" /><Stat icon={<Trophy />} value={`${mastered} kata`} label="Diingat dalam 3 ulasan" color="lavender" /></div>
          <div className="section-heading"><div><h2>Lanjutkan perjalananmu</h2><p>Mulai dari sapaan, sampai percakapan pertama.</p></div><Link href="/learn" className="text-link">Semua unit</Link></div>
          <div className="unit-list">{units.slice(0, 3).map((unit, i) => <UnitCard key={unit.id} unit={unit} index={i} onStart={() => startLesson(unit)} />)}</div>
          <div className="section-heading"><div><h2>Cara lain untuk berkembang</h2><p>Ganti suasana, tetap belajar.</p></div></div><div className="explore-grid"><Explore href="/live" icon={<Mic />} title="Live Call bareng pet" description="Ngobrol suara real-time." color="lavender" /><Explore href="/practice" icon={<Headphones />} title="Latih telingamu" description="Dengar. Kenali. Ingat." color="peach" /><Explore href="/vocabulary" icon={<BookMarked />} title="Koleksi kosakata" description={`Jelajahi ${vocabulary.length} kata HSK 1.`} color="mint" /></div>
        </>}
        {view === "learn" && <><PageHeading eyebrow="SEDIKIT DEMI SEDIKIT" title="Jalur belajar HSK 1" description={`${units.length} unit tematik untuk menjelajahi ${vocabulary.length} kosakata HSK 3.0. Semua unit bisa kamu buka.`} /><div className="curriculum-banner"><GraduationCap size={30} /><div><strong>Kurikulum HSK 3.0 · Silabus ujian 2025</strong><p>Hanzi, pinyin, arti Indonesia, dan contoh di setiap kartu.</p></div><span className="pill green">{percent(known, vocabulary.length)}% dipelajari</span></div><PinyinIntro /><div className="unit-list">{units.map((unit, i) => <UnitCard key={unit.id} unit={unit} index={i} onStart={() => startLesson(unit)} />)}</div></>}
        {view === "vocabulary" && <VocabularyBrowser />}
        {view === "hanzi" && <HanziStudio />}
        {view === "practice" && <><PageHeading eyebrow="INGAT LEBIH LAMA" title="Ruang latihan HSK 1" description="Pilih cara berlatih hari ini — dari kosakata, mendengar, isi rumpang tata bahasa, susun kalimat, hingga pemahaman dialog." /><div className="review-banner"><div><span className="pill green">PENGULANGAN TERJADWAL</span><h2>{due.length ? `${due.length} kata menunggumu` : "Ingatanmu siap tumbuh"}</h2><p>{due.length ? "Ulangi kata pada waktunya agar makin melekat." : "Setelah belajar, kata akan dijadwalkan untuk diulang."}</p></div><button className="btn dark" disabled={!due.length} onClick={() => startQuiz(due, "meaning", Math.min(20, due.length))}>Ulangi sekarang</button></div><div className="practice-grid"><PracticeTile title="Tebak arti" text="Lihat hanzi dan pilih arti bahasa Indonesianya." icon={<BookOpen />} badge="10 SOAL" onClick={() => startQuiz()} /><PracticeTile title="Kenali hanzi" text="Dari arti Indonesia, temukan karakter yang tepat." icon={<Languages />} badge="10 SOAL" onClick={() => startQuiz(vocabulary, "hanzi")} /><PracticeTile title="Dengar & pahami" text="Dengarkan suara Mandarin dan temukan artinya." icon={<Headphones />} badge="10 SOAL" onClick={() => startQuiz(vocabulary, "listening")} /><PracticeTile title="Isi rumpang kalimat" text="Lengkapi kalimat HSK 1 dengan kata penggolong, partikel, atau kata kerja yang tepat." icon={<FileCheck2 />} badge={`${drills.fillBlank.length} BANK SOAL`} onClick={() => startDrill("fillBlank", 10)} /><PracticeTile title="Susun kalimat" text="Latih urutan kata Mandarin (Subjek–Waktu–Tempat–Kerja–Objek) dengan menyusun potongan kata." icon={<ListOrdered />} badge={`${drills.sentenceOrder.length} BANK SOAL`} onClick={() => startDrill("sentenceOrder", 10)} /><PracticeTile title="Pemahaman bacaan & dialog" text="Uji pemahaman kalimat (Benar/Salah) dan pilih balasan dialog singkat ala ujian HSK 1." icon={<MessageCircle />} badge={`${drills.trueFalse.length + drills.dialogueChoice.length} BANK SOAL`} onClick={() => startDrill("comprehension", 10)} /><PracticeTile title="Evaluasi HSK 1" text="20 soal mendengar dan 20 soal kosakata dari seluruh 300 kata HSK 1." icon={<Trophy />} badge="40 SOAL" onClick={() => startQuiz(vocabulary, "exam", 40)} /></div><div className="notice">Audio Mandarin menggunakan suara neural (cewek usia 20-an) tanpa perlu memasang paket suara Windows. Atur karakter, suara, nada, dan kecepatannya di <Link href="/pet">Pet-ku</Link>.</div></>}
        {view === "grammar" && <GrammarBrowser />}
        {view === "conversation" && <Conversation />}
        {view === "pet" && <PetStudio />}
        {view === "progress" && <ProgressView />}
        {view === "sources" && <Sources />}
        </>}
        <footer className="main-footer"><span>Belajar dengan rasa ingin tahu. 学无止境。</span><Link href="/sources">Materi & atribusi</Link></footer>
      </main>
      <aside className="right-column"><section className="companion-card"><div className="row between"><h2>Teman belajarmu</h2><Link className="icon-button" href="/pet" aria-label="Kustomisasi pet"><Settings2 size={18} /></Link></div><div className="mini-pet-scene"><div className="mini-pet-circle" /><PetAvatar pet={progress.pet} talking={speech.speaking} className="sidebar-pet" /><span className="pet-name-tag">{progress.pet.name} <span>{persona.emoji} {personaLabel}</span></span></div><h3>{persona.companionTitle}</h3><p>{companionSubtitle}</p><button className="btn secondary full" onClick={speakGreeting}><Volume2 size={17} />{speech.loading ? "Menyiapkan suara…" : speech.speaking ? "Hentikan suara" : `Dengarkan ${progress.pet.name}`}</button>{speech.error && <p className="audio-error" role="status">{speech.error}</p>}<Link href="/live" className="pet-chat-link">Live Call bareng {progress.pet.name} →</Link></section>
      <section className="goal-card"><div className="row between"><h2>Target harian</h2><Target size={19} /></div><div className="goal-number">{Math.min(dailyCount, progress.dailyGoal)}<span> / {progress.dailyGoal} latihan</span></div><div className="progress-track"><span style={{ width: `${Math.min(100, percent(dailyCount, progress.dailyGoal))}%` }} /></div><p>{dailyCount >= progress.dailyGoal ? "Target tercapai. Bagus sekali! 🎉" : `${Math.max(0, progress.dailyGoal - dailyCount)} latihan lagi. Kamu bisa!`}</p><div className="week-dots">{Array.from({ length: 7 }, (_, i) => { const d = new Date(now - (6 - i) * 86400000); const active = Boolean(progress.activities[todayKey(d)]); return <div key={i}><span className={active ? "checked" : i === 6 ? "today" : ""}>{active ? <Check size={15} /> : "·"}</span><small>{new Intl.DateTimeFormat("id-ID", { weekday: "narrow", timeZone: "Asia/Jakarta" }).format(d)}</small></div>; })}</div></section>
      <section className="phrase-card"><span className="eyebrow">FRASA UNTUK HARI INI</span><h3 lang="zh-CN" className="hanzi">慢慢来。</h3><p className="pinyin">Mànman lái.</p><p>Pelan-pelan saja.</p><SoundButton text="慢慢来。" label="Dengarkan frasa hari ini" /><small>Frasa tambahan untuk menyemangatimu.</small></section></aside>
    </div></div>
  </div>;
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="page-intro"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>; }
function Stat({ icon, value, label, color }: { icon: React.ReactNode; value: string; label: string; color: string }) { return <div className="stat-card"><span className={`stat-icon ${color}`}>{icon}</span><div><strong>{value}</strong><span>{label}</span></div></div>; }
function Explore({ href, icon, title, description, color }: { href: string; icon: React.ReactNode; title: string; description: string; color: string }) { return <Link className={`explore-card ${color}`} href={href}><span className="explore-icon">{icon}</span><h3>{title}</h3><p>{description}</p></Link>; }
function UnitCard({ unit, index, onStart }: { unit: Unit; index: number; onStart: () => void }) {
  const { progress } = useProgress(); const words = vocabulary.filter(v => v.unitId === unit.id); const learned = words.filter(v => progress.reviews[v.id]).length;
  return <button className="unit-card" onClick={onStart}><span className={`unit-icon hanzi tint-${index % 4}`}>{unitSymbols[index % unitSymbols.length]}</span><div className="unit-content"><span className="unit-meta">UNIT {String(index + 1).padStart(2, "0")} <span>·</span> {words.length} KATA</span><h3>{unit.title}</h3><p>{unit.description}</p></div><div className="unit-progress"><span>{learned === words.length && words.length ? <CheckCircle /> : `${learned}/${words.length}`}</span><div className="progress-track"><span style={{ width: `${percent(learned, words.length)}%` }} /></div><small>{learned === words.length && words.length ? "Pelajari lagi" : learned ? "Lanjutkan" : "Mulai unit"}</small></div></button>;
}
function CheckCircle() { return <span className="round-check"><Check size={17} /></span>; }
function PracticeTile({ title, text, icon, badge, onClick }: { title: string; text: string; icon: React.ReactNode; badge: string; onClick: () => void }) { return <button className="practice-tile" onClick={onClick}><div className="row between"><span className="practice-icon">{icon}</span><span className="pill muted">{badge}</span></div><h2>{title}</h2><p>{text}</p><span className="text-link">Mulai latihan</span></button>; }

function VocabularyBrowser() {
  const { progress } = useProgress(); const [search, setSearch] = useState(""); const [unitId, setUnitId] = useState(""); const [filter, setFilter] = useState("all"); const [limit, setLimit] = useState(24);
  const words = vocabulary.filter(v => (!unitId || v.unitId === unitId) && (filter === "all" || filter === "saved" && progress.bookmarks.includes(v.id) || filter === "new" && !progress.reviews[v.id] || filter === "learned" && progress.reviews[v.id]) && fold(`${v.hanzi} ${v.pinyin} ${v.meaning}`).includes(fold(search.trim())));
  return <><PageHeading eyebrow="KOLEKSI KATA PERTAMAMU" title="Satu kata, banyak kemungkinan." description={`${vocabulary.length} entri HSK 1 (3.0), dengan pinyin, arti Indonesia, dan contoh penggunaannya.`} /><div className="vocab-toolbar"><label className="search-field"><Search size={20} /><input aria-label="Cari kosakata" placeholder="Cari hanzi, pinyin, atau arti…" value={search} onChange={e => { setSearch(e.target.value); setLimit(24); }} /></label><label className="select-field"><select aria-label="Filter unit" value={unitId} onChange={e => { setUnitId(e.target.value); setLimit(24); }}><option value="">Semua unit</option>{units.map(u => <option key={u.id} value={u.id}>{u.title}</option>)}</select><ChevronDown size={16} /></label></div><div className="filter-row">{[["all", "Semua kata"], ["saved", "Disimpan"], ["new", "Belum dipelajari"], ["learned", "Sudah dipelajari"]].map(([key, label]) => <button key={key} className={`filter-chip ${filter === key ? "selected" : ""}`} onClick={() => { setFilter(key); setLimit(24); }}>{label}</button>)}<span className="subtle">{words.length} kata</span></div>{words.length ? <><div className="vocabulary-grid">{words.slice(0, limit).map(word => <WordCard key={word.id} word={word} />)}</div>{limit < words.length && <button className="btn secondary load-more" onClick={() => setLimit(limit + 24)}>Tampilkan lebih banyak ({words.length - limit} tersisa)</button>}</> : <div className="empty-state"><Search size={30} /><h2>Belum ada kata di sini.</h2><p>Coba kata pencarian lain, atau simpan kata dengan ikon bookmark.</p></div>}</>;
}

function PinyinIntro() {
  return <details className="pinyin-panel"><summary><span className="pinyin-icon">ā</span><div><strong>Mulai di sini: pinyin & empat nada</strong><p>Fondasi sebelum mengingat hanzi.</p></div><ChevronDown size={20} /></summary><div className="pinyin-content"><p>Pinyin adalah panduan bunyi Mandarin dengan huruf Latin. Tanda di atas vokal menunjukkan nada; nada bisa mengubah arti kata.</p><div className="tone-grid">{[["mā", "妈", "Ibu", "Tinggi dan rata", "—"], ["má", "麻", "Rami / kebas", "Naik, seperti bertanya", "／"], ["mǎ", "马", "Kuda", "Rendah, lalu naik", "∨"], ["mà", "骂", "Memarahi", "Turun dengan tegas", "＼"], ["ma", "吗", "Partikel tanya", "Pendek dan ringan", "·"]].map(([pinyin, hanzi, meaning, hint, mark], i) => <div key={pinyin} className="tone-card"><span className="tone-line">{mark}</span><h3>{pinyin}</h3><p>{i < 4 ? `Nada ${i + 1}` : "Nada netral"}</p><small>{hint}</small><SoundButton text={hanzi} label={`Dengarkan ${pinyin}, ${meaning}`} /></div>)}</div><p className="small-note">Contoh lima nada ini mencakup kata tambahan di luar daftar HSK 1.</p><div className="pinyin-guide"><div><h3>Bunyi awal (inisial)</h3><p className="pinyin">b p m f · d t n l · g k h · j q x · zh ch sh r · z c s</p><p><b>j, q, x</b> dan <b>zh, ch, sh</b> berbeda. Dengarkan contoh sebelum menirukan. Huruf <b>q</b> bukan dibaca seperti “k” Indonesia.</p></div><div><h3>Bunyi akhir (final)</h3><p className="pinyin">a o e i u ü · ai ei ao ou · an en ang eng ong</p><p>Untuk <b>ü</b>, ucapkan “i” dengan bibir membulat. Pada ju, qu, xu dan yu, titik ü tidak ditulis.</p></div></div><h3>Perubahan nada saat berbicara</h3><p>Dua nada ketiga berurutan: nada pertama biasanya naik seperti nada kedua. 你好 ditulis <em>nǐ hǎo</em>, tetapi bunyinya mendekati <em>ní hǎo</em>. 不 menjadi <em>bú</em> sebelum nada keempat; 一 dapat berubah menjadi <em>yí</em> atau <em>yì</em> sesuai nada setelahnya.</p><PronunciationLessons /></div></details>;
}

function GrammarBrowser() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const categories = ["Semua", ...Array.from(new Set(grammar.map(g => g.category)))];
  const filtered = grammar.filter(g => (category === "Semua" || g.category === category) && fold(`${g.title} ${g.pattern} ${g.explanation} ${g.category}`).includes(fold(search)));
  return <><PageHeading eyebrow="PAHAMI POLANYA · HSK 1 LENGKAP" title="Tata bahasa, tanpa ribet." description={`${grammar.length} pola inti HSK 1 (Standar 3.0) dengan penjelasan bahasa Indonesia dan contoh yang bisa didengarkan.`} /><PinyinIntro /><label className="search-field grammar-search"><Search size={20} /><input aria-label="Cari tata bahasa" placeholder="Cari pola, misalnya 是, 吗, 星期, 给, atau pertanyaan…" value={search} onChange={e => setSearch(e.target.value)} /></label><div className="filter-row">{categories.map(cat => <button key={cat} type="button" className={`filter-chip ${category === cat ? "selected" : ""}`} onClick={() => setCategory(cat)}>{cat}</button>)}<span className="subtle">{filtered.length} pola</span></div><div className="grammar-list">{filtered.map((g, i) => <details key={g.id} className="grammar-card" open={search ? true : undefined}><summary><span className="grammar-number">{String(i + 1).padStart(2, "0")}</span><div><div className="row" style={{ gap: 8 }}><h2>{g.title}</h2><span className="pill muted">{g.category}</span></div><span className="grammar-pattern">{g.pattern}</span></div><ChevronDown size={20} /></summary><div className="grammar-body"><p>{g.explanation}</p>{g.examples.map((e, j) => <div className="grammar-example" key={j}><div><p className="hanzi" lang="zh-CN">{e.hanzi}</p><p className="pinyin">{e.pinyin}</p><p>{e.meaning}</p></div><SoundButton text={e.hanzi} /></div>)}</div></details>)}{!filtered.length && <div className="empty-state">Pola belum ditemukan. Coba kata lain.</div>}</div></>;
}

function PronunciationLessons() {
  return <div className="pronunciation-lessons"><h3>{pronunciation.length} panduan bunyi & pelafalan</h3>{pronunciation.map(item => <details key={item.id} className="pronunciation-lesson"><summary>{item.title}</summary><p>{item.description}</p><div className="pronunciation-examples">{item.examples.map((example, i) => <div key={i}><strong lang="zh-CN" className="hanzi">{example.hanzi}</strong><span className="pinyin">{example.pinyin}</span><span>{example.meaning}</span><SoundButton text={example.hanzi} label={`Dengarkan ${example.hanzi}`} /></div>)}</div></details>)}</div>;
}

function PetStudio() {
  const { progress } = useProgress();
  const speech = useMandarinSpeech();
  const persona = getPersona(progress.pet.personality);
  const [message, setMessage] = useState(() => resolveGreetingText(progress.pet));
  const personaLabel =
    progress.pet.personality === "custom" && progress.pet.customLabel.trim()
      ? progress.pet.customLabel.trim()
      : persona.label;
  const defaultVoiceInfo = MANDARIN_FEMALE_VOICES.find((v) => v.id === persona.defaultVoice);

  function patchPet(patch: Partial<PetAppearance>) {
    updateProgress((p) => ({ ...p, pet: { ...p.pet, ...patch } }));
  }

  function selectPersonality(nextPersonality: PetPersonality) {
    const nextPersona = getPersona(nextPersonality);
    patchPet({ personality: nextPersonality });
    setMessage(
      nextPersonality === "custom" && progress.pet.customGreeting.trim()
        ? progress.pet.customGreeting.trim()
        : nextPersona.studioTestText,
    );
  }

  const stageCaption = speech.loading
    ? "Menyiapkan suara Mandarin…"
    : speech.speaking
      ? "Sedang berbicara…"
      : `${persona.emoji} Karakter: ${personaLabel}`;

  return (
    <>
      <PageHeading
        eyebrow="TEMAN KECIL, SEMANGAT BESAR"
        title="Kenalan dengan pet-mu."
        description="Atur tampilan, karakter kepribadian, dan suara neural cewek Mandarin usia 20-an sesuai gayamu. Setiap perubahan langsung tersimpan."
      />
      <div className="pet-studio">
        <section className={`pet-stage stage-${progress.pet.color}`}>
          <span className="pill light">
            {persona.emoji} {personaLabel.toUpperCase()} · CEWEK 20-AN
          </span>
          <div className="studio-bubble">
            <span lang="zh-CN">{persona.heroBubbleHanzi(progress.pet.name)}</span>
            <small>
              {progress.pet.personality === "custom" && progress.pet.customStyle.trim()
                ? progress.pet.customStyle.trim()
                : persona.greetingSub}
            </small>
          </div>
          <PetAvatar pet={progress.pet} talking={speech.speaking} happy className="studio-pet" />
          <div className="studio-stars">
            ✧ <span>✦</span> ✧
          </div>
          <h2>{progress.pet.name}</h2>
          <span className="stage-caption">{stageCaption}</span>
        </section>

        <section className="pet-controls">
          <div className="field">
            <label htmlFor="pet-name">Nama panggilan</label>
            <input
              id="pet-name"
              maxLength={24}
              value={progress.pet.name}
              onChange={(e) => {
                if (e.target.value.trim()) patchPet({ name: e.target.value });
              }}
            />
          </div>

          <fieldset>
            <legend>Karakter & kepribadian</legend>
            <div className="choice-grid persona-grid">
              {PET_PERSONALITY_LIST.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={progress.pet.personality === item.id}
                  className={`choice-button persona-choice ${progress.pet.personality === item.id ? "selected" : ""}`}
                  onClick={() => selectPersonality(item.id)}
                >
                  <span>{item.emoji}</span>
                  {item.label}
                </button>
              ))}
            </div>
            <p className="persona-hint">{persona.shortDesc}</p>
          </fieldset>

          {progress.pet.personality === "custom" && (
            <div className="custom-persona-box">
              <div className="field">
                <label htmlFor="custom-persona-label">Nama karakter custom</label>
                <input
                  id="custom-persona-label"
                  maxLength={32}
                  placeholder="Contoh: Ngantuk, Tsundere, Dramatis, Anak Jaksel…"
                  value={progress.pet.customLabel}
                  onChange={(e) => patchPet({ customLabel: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="custom-persona-style">Gaya bicara / mood</label>
                <input
                  id="custom-persona-style"
                  maxLength={160}
                  placeholder="Contoh: Cewek 20-an receh, suka ngajak jajan boba, santai…"
                  value={progress.pet.customStyle}
                  onChange={(e) => patchPet({ customStyle: e.target.value })}
                />
                <small>
                  Ditampilkan di kartu Bao & dikirim sebagai instruksi gaya bicara jika memakai OpenAI TTS.
                </small>
              </div>
              <div className="field">
                <label htmlFor="custom-persona-greeting">Sapaan Mandarin custom (opsional)</label>
                <input
                  id="custom-persona-greeting"
                  lang="zh-CN"
                  maxLength={120}
                  placeholder="Contoh: 你好！我们先喝奶茶，再学汉语吧！"
                  value={progress.pet.customGreeting}
                  onChange={(e) => {
                    patchPet({ customGreeting: e.target.value });
                    if (e.target.value.trim()) setMessage(e.target.value);
                  }}
                />
              </div>
            </div>
          )}

          <fieldset>
            <legend>Pilih bentuk pet</legend>
            <div className="choice-grid three">
              {([
                ["panda", "Panda", "🐼"],
                ["cat", "Kucing", "🐱"],
                ["dragon", "Naga", "🐉"],
              ] as const).map(([species, label, emoji]) => (
                <button
                  key={species}
                  type="button"
                  aria-pressed={progress.pet.species === species}
                  className={`choice-button ${progress.pet.species === species ? "selected" : ""}`}
                  onClick={() => patchPet({ species })}
                >
                  <span>{emoji}</span>
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Warna favorit</legend>
            <div className="color-options">
              {([
                ["mint", "Mint"],
                ["lavender", "Lavender"],
                ["peach", "Peach"],
                ["sky", "Biru langit"],
              ] as const).map(([color, label]) => (
                <button
                  key={color}
                  type="button"
                  aria-label={label}
                  aria-pressed={progress.pet.color === color}
                  className={`color-swatch ${color} ${progress.pet.color === color ? "selected" : ""}`}
                  onClick={() => patchPet({ color })}
                >
                  {progress.pet.color === color && <Check size={20} />}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>Sedikit aksesori</legend>
            <div className="choice-grid two">
              {([
                ["scarf", "Syal"],
                ["headphones", "Headphone"],
                ["flower", "Bunga"],
                ["none", "Tanpa aksesori"],
              ] as const).map(([accessory, label]) => (
                <button
                  key={accessory}
                  type="button"
                  aria-pressed={progress.pet.accessory === accessory}
                  className={`choice-button ${progress.pet.accessory === accessory ? "selected" : ""}`}
                  onClick={() => patchPet({ accessory })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="field">
            <label htmlFor="voice-select">Suara Mandarin (Cewek 20-an · Neural)</label>
            <select
              id="voice-select"
              value={progress.voiceURI}
              onChange={(e) =>
                updateProgress((p) => ({ ...p, voiceURI: e.target.value }))
              }
            >
              <option value="">
                Otomatis · ikut karakter ({defaultVoiceInfo?.label ?? "Xiaoxiao"})
              </option>
              {speech.neuralVoices.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.vibe}
                </option>
              ))}
            </select>
            <small>
              Menggunakan suara neural Mandarin langsung dari server — tidak perlu install paket bahasa di Windows/HP.
            </small>
          </div>

          <div className="field">
            <label htmlFor="speech-rate">
              Kecepatan bicara <span>{progress.rate.toFixed(2)}×</span>
            </label>
            <input
              id="speech-rate"
              type="range"
              min="0.5"
              max="1.2"
              step="0.05"
              value={progress.rate}
              onChange={(e) =>
                updateProgress((p) => ({ ...p, rate: Number(e.target.value) }))
              }
            />
          </div>

          <div className="field">
            <label htmlFor="speech-pitch">
              Nada suara (Pitch){" "}
              <span>
                {progress.pitch > 0 ? `+${progress.pitch}` : progress.pitch} Hz
              </span>
            </label>
            <input
              id="speech-pitch"
              type="range"
              min="-12"
              max="16"
              step="1"
              value={progress.pitch}
              onChange={(e) =>
                updateProgress((p) => ({ ...p, pitch: Number(e.target.value) }))
              }
            />
            <small>Geser ke kiri untuk suara lebih dewasa/kalem, ke kanan untuk suara lebih ceria/enerjik.</small>
          </div>
        </section>
      </div>

      <section className="test-voice-card">
        <div>
          <h2>Coba ajak {progress.pet.name} bicara</h2>
          <p>
            Ketik kalimat Mandarin atau klik contoh cepat di bawah untuk langsung mengetes suara & karakter{" "}
            <strong>{personaLabel}</strong>.
          </p>
        </div>
        <div className="row wrap">
          {[
            { label: `${persona.emoji} Sapaan ${personaLabel}`, text: resolveGreetingText(progress.pet) },
            { label: "😆 Versi Funny", text: "哈哈，你好！今天别偷懒，我们一起学汉语吧！" },
            { label: "💼 Versi Professional", text: "您好，很高兴见到您。请跟我一起练习标准发音。" },
            { label: "🥟 Versi Hungry", text: "我好饿啊！学完这个词，我们去吃包子吧！" },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="filter-chip selected"
              onClick={() => {
                setMessage(preset.text);
                void speech.speak(preset.text, speechOptionsFromProgress(progress));
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="sr-only">Kalimat untuk dibacakan</span>
          <input
            lang="zh-CN"
            maxLength={300}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
        </label>
        <button
          className="btn primary"
          disabled={!message.trim() || speech.loading}
          onClick={() =>
            speech.speaking
              ? speech.stop()
              : void speech.speak(message, speechOptionsFromProgress(progress))
          }
        >
          <Volume2 size={18} />
          {speech.loading
            ? "Menyiapkan suara…"
            : speech.speaking
              ? "Hentikan"
              : "Dengarkan suara"}
        </button>
        {speech.error && (
          <p className="notice warning" role="status">
            {speech.error}
          </p>
        )}
      </section>
    </>
  );
}

function ProgressView() {
  const { progress } = useProgress(); const fileRef = useRef<HTMLInputElement>(null); const [notice, setNotice] = useState(""); const [confirmReset, setConfirmReset] = useState(false);
  const learned = vocabulary.filter(v => progress.reviews[v.id]).length; const mastered = vocabulary.filter(v => (progress.reviews[v.id]?.box ?? 0) >= 3).length;
  function exportData() { const blob = new Blob([JSON.stringify(progress, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = `lingo10-mandarin-${todayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  return <><PageHeading eyebrow="SETIAP LANGKAH BERARTI" title="Lihat sejauh apa kamu tumbuh." description="Progres disimpan di browser ini. Ekspor cadangan untuk pindah perangkat atau menjaga hasil belajarmu." /><div className="stats-grid"><Stat icon={<BookOpen />} value={`${learned}`} label="Kata dipelajari" color="mint" /><Stat icon={<Star />} value={`${mastered}`} label="Diingat 3 ulasan" color="lavender" /><Stat icon={<Flame />} value={`${streak(progress.activities)} hari`} label="Streak saat ini" color="peach" /></div><section className="progress-overview"><div className="row between"><h2>Kosakata HSK 1 · 3.0</h2><strong>{percent(learned, vocabulary.length)}%</strong></div><div className="progress-track"><span style={{ width: `${percent(learned, vocabulary.length)}%` }} /></div><p>{learned} dari {vocabulary.length} kata sudah kamu temui. Penguasaan diukur dari pengulangan, bukan sekadar membuka kartu.</p><label className="goal-setting">Target latihan per hari<select value={progress.dailyGoal} onChange={e => updateProgress(p => ({ ...p, dailyGoal: Number(e.target.value) }))}>{[5, 10, 15, 20, 30, 50].map(n => <option key={n} value={n}>{n} latihan</option>)}</select></label></section><div className="section-heading"><h2>Riwayat latihan</h2><span className="subtle">{progress.sessions.length} sesi</span></div>{progress.sessions.length ? <div className="history-list">{progress.sessions.map(s => <article key={s.id}><span className="history-icon"><Check size={20} /></span><div><h3>{s.label}</h3><p>{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(s.date))} WIB</p></div><strong>{s.score}/{s.total}</strong></article>)}</div> : <div className="empty-state"><ChartNoAxesCombined size={32} /><h2>Cerita belajarmu baru dimulai.</h2><p>Selesaikan satu unit atau latihan untuk melihat riwayat di sini.</p><Link className="btn primary" href="/learn">Mulai satu unit</Link></div>}<section className="backup-card"><h2>Data milikmu, tetap di tanganmu.</h2><p>Cadangan berisi progres dan pengaturan pet. Audio mikrofon tidak ikut disimpan.</p><div className="row wrap"><button className="btn secondary" onClick={exportData}><Download size={18} />Ekspor progres</button><button className="btn secondary" onClick={() => fileRef.current?.click()}><Upload size={18} />Impor cadangan</button><button className="btn ghost danger" onClick={() => setConfirmReset(true)}>Reset progres</button></div><input hidden ref={fileRef} type="file" accept="application/json,.json" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 2_000_000) { setNotice("File terlalu besar. Batas cadangan 2 MB."); return; } try { importProgress(await file.text()); setNotice("Cadangan berhasil dimuat."); } catch { setNotice("Cadangan tidak valid. Data lama tetap aman."); } e.target.value = ""; }} />{notice && <p role="status" className="notice">{notice}</p>}{confirmReset && <div className="notice warning"><p>Hapus seluruh progres, riwayat, dan pengaturan pet dari browser ini?</p><div className="row"><button className="btn secondary" onClick={() => setConfirmReset(false)}>Batal</button><button className="btn danger-button" onClick={() => { resetProgress(); setConfirmReset(false); setNotice("Progres lokal sudah direset."); }}>Ya, reset semuanya</button></div></div>}</section></>;
}

function Sources() { return <><PageHeading eyebrow="BELAJAR DENGAN SUMBER YANG JELAS" title="Tentang materi Lingo10" description="Bahasa Mandarin sebagai tujuan, bahasa Indonesia sebagai panduan." /><section className="sources-card"><h2>Cakupan HSK 1 · Standar 3.0</h2><p>Aplikasi menggunakan daftar level 1 pada silabus ujian HSK terbitan 2025. Standar ujian ini berbeda dari HSK 2.0 (150 kata) dan standar tingkat kemampuan 2021 yang sering juga disebut HSK 3.0.</p><div className="source-counts"><span><b>{vocabulary.length}</b> kosakata</span><span><b>{characters.length}</b> Hanzi + guratan</span><span><b>{grammar.length}</b> pola bahasa</span><span><b>{drills.fillBlank.length + drills.sentenceOrder.length + drills.trueFalse.length + drills.dialogueChoice.length}</b> soal kalimat</span></div><p>Seluruh 300 entri kosakata HSK 1 (Standar 3.0 · 2025) beserta 248 karakter Hanzi unik, kelas kata bahasa Indonesia, 50 pola tata bahasa, 20 dialog, 10 panduan pelafalan, dan 90 soal latihan kalimat/pemahaman disertakan dalam paket belajar ini.</p><a className="btn secondary" href="/data/hsk1-3.0-indonesia.json" download><Download size={18} />Unduh semua materi HSK 1 (JSON)</a><h2>Referensi & atribusi</h2><ol className="source-list"><li><a href="https://www.chinesetest.cn/hsk" target="_blank" rel="noreferrer">Chinese Testing International — HSK & silabus resmi</a><p>Rujukan cakupan dan versi kurikulum HSK 3.0 Level 1.</p></li><li><a href="https://github.com/marpalo/hsk-vocabulary-dataset" target="_blank" rel="noreferrer">marpalo / HSK Vocabulary Dataset &amp; uranbekanarbaev / hsk-3.0-vocabulary-dataset</a><p>Daftar kosakata resmi HSK 3.0 level 1 (300 kata, cross-checked 100%). Data: <a href="https://chinese-typing-practice.com/data/">chinese-typing-practice.com/data/</a> · CC BY 4.0; layer CC-CEDICT berlisensi CC BY-SA 4.0.</p></li><li><a href="https://github.com/chanind/hanzi-writer-data" target="_blank" rel="noreferrer">Make Me a Hanzi &amp; Hanzi Writer Data</a><p>Data urutan guratan SVG (<code>public/data/hanzi/</code>), radikal Kangxi, dan dekomposisi karakter untuk seluruh 248 Hanzi HSK 1 (Arphic / LGPL / MIT).</p></li><li><a href="https://tenmin.ai/" target="_blank" rel="noreferrer">Tenmin</a><p>Referensi pengalaman pendamping percakapan suara. Karakter, tampilan, dan materi Lingo10 dibuat terpisah.</p></li></ol><h2>Suara & privasi</h2><p>Pet membacakan Mandarin menggunakan suara neural (cewek usia 20-an) melalui server aplikasi sehingga langsung aktif tanpa perlu menginstal paket suara Mandarin di Windows atau HP, dengan cadangan suara browser saat offline. Rekaman latihan lokal tetap di memori browser dan dilepas saat meninggalkan latihan.</p><p>Progres disimpan di browser ini, tanpa login atau sinkronisasi cloud. Gunakan ekspor cadangan sebelum membersihkan data browser.</p><Link className="btn secondary" href="/learn"><BookOpen size={18} />Jelajahi materi</Link></section></>; }

"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Mic, Square } from "lucide-react";

type RecognitionResult = {
  results: { length: number; [index: number]: { [index: number]: { transcript: string } } };
};
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionResult) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

function normalize(text: string) {
  return text.normalize("NFKC").replace(/[\p{P}\p{S}\s]/gu, "");
}

interface SpeakingPracticeProps {
  text: string;
  pinyin: string;
  meaning: string;
  onMatch?: () => void;
}

export function SpeakingPractice(props: SpeakingPracticeProps) {
  const matched = useRef(new Set<string>());
  const onMatch = () => {
    if (matched.current.has(props.text)) return;
    matched.current.add(props.text);
    props.onMatch?.();
  };
  // Changing the practice sentence stops all microphone work from the old one.
  return <SpeakingPracticeContent key={props.text} {...props} onMatch={onMatch} />;
}

function SpeakingPracticeContent({ text, pinyin, meaning, onMatch }: SpeakingPracticeProps) {
  const inputId = useId();
  const [recognitionAvailable, setRecognitionAvailable] = useState(false);
  const [listening, setListening] = useState(false);
  const [recording, setRecording] = useState(false);
  const [acquiring, setAcquiring] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<"match" | "different" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [inputSource, setInputSource] = useState<"voice" | "manual">("manual");

  const mounted = useRef(false);
  const recognition = useRef<Recognition | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const audioUrl = useRef<string | null>(null);
  const recordTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const speechTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requesting = useRef(false);

  const releaseStream = useCallback(() => {
    if (recordTimer.current) clearInterval(recordTimer.current);
    recordTimer.current = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);

  useEffect(() => {
    mounted.current = true;
    const timer = setTimeout(() => {
      const browser = window as RecognitionWindow;
      setRecognitionAvailable(Boolean(browser.SpeechRecognition || browser.webkitSpeechRecognition));
    }, 0);
    return () => {
      mounted.current = false;
      clearTimeout(timer);
      if (speechTimer.current) clearTimeout(speechTimer.current);
      if (recognition.current) {
        recognition.current.onresult = null;
        recognition.current.onerror = null;
        recognition.current.onend = null;
        recognition.current.abort();
        recognition.current = null;
      }
      if (recorder.current) {
        recorder.current.ondataavailable = null;
        recorder.current.onstop = null;
        recorder.current.onerror = null;
        if (recorder.current.state !== "inactive") recorder.current.stop();
        recorder.current = null;
      }
      releaseStream();
      if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    };
  }, [releaseStream]);

  const compare = (answer: string) => {
    const isMatch = /\p{Script=Han}/u.test(answer) && normalize(answer) === normalize(text);
    setResult(isMatch ? "match" : "different");
    if (isMatch) onMatch?.();
  };

  const stopListening = () => {
    if (speechTimer.current) clearTimeout(speechTimer.current);
    speechTimer.current = null;
    recognition.current?.stop();
  };

  const startListening = () => {
    if (recognition.current || recorder.current || requesting.current) return;
    setError(null);
    setResult(null);
    const browser = window as RecognitionWindow;
    const Constructor = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Constructor) {
      setError("Pengenalan suara belum didukung browser ini. Gunakan rekaman lokal atau ketik hasil latihan.");
      return;
    }
    const instance = new Constructor();
    instance.lang = "zh-CN";
    instance.continuous = false;
    instance.interimResults = false;
    instance.onresult = (event) => {
      if (!mounted.current || recognition.current !== instance) return;
      const recognized = Array.from({ length: event.results.length }, (_, i) => event.results[i][0].transcript).join("");
      setTranscript(recognized);
      setInputSource("voice");
      compare(recognized);
    };
    instance.onerror = (event) => {
      if (!mounted.current || recognition.current !== instance) return;
      const messages: Record<string, string> = {
        "not-allowed": "Izin mikrofon ditolak. Aktifkan izin di browser, atau ketik hasil latihan di bawah.",
        "service-not-allowed": "Layanan pengenalan suara tidak tersedia. Gunakan rekaman lokal atau ketik jawaban.",
        "no-speech": "Suara belum terdeteksi. Coba lagi dan ucapkan kalimat dengan jelas.",
        network: "Pengenalan suara membutuhkan koneksi ke layanan browser. Periksa internet atau gunakan rekaman lokal.",
        "audio-capture": "Mikrofon tidak tersedia atau sedang dipakai aplikasi lain.",
      };
      if (event.error !== "aborted") setError(messages[event.error] ?? "Suara belum bisa dikenali. Kamu bisa mencoba lagi atau mengetik hasil latihan.");
    };
    instance.onend = () => {
      if (!mounted.current || recognition.current !== instance) return;
      if (speechTimer.current) clearTimeout(speechTimer.current);
      speechTimer.current = null;
      recognition.current = null;
      setListening(false);
    };
    recognition.current = instance;
    try {
      setListening(true);
      instance.start();
      speechTimer.current = setTimeout(() => instance.stop(), 30_000);
    } catch {
      recognition.current = null;
      setListening(false);
      setError("Pengenalan suara tidak dapat dimulai. Gunakan browser yang mendukung atau ketik jawabanmu.");
    }
  };

  const stopRecording = () => {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    releaseStream();
    setRecording(false);
  };

  const startRecording = async () => {
    if (requesting.current || recorder.current || recognition.current) return;
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Rekam suara tidak tersedia. Gunakan HTTPS atau localhost, dan browser yang mendukung mikrofon.");
      return;
    }
    requesting.current = true;
    setAcquiring(true);
    let newStream: MediaStream;
    try {
      newStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (cause) {
      requesting.current = false;
      if (!mounted.current) return;
      setAcquiring(false);
      setError(cause instanceof Error && cause.name === "NotAllowedError"
        ? "Izin mikrofon ditolak. Kamu tetap bisa berlatih dengan membaca atau mengetik."
        : "Mikrofon tidak bisa diakses. Periksa perangkat dan izin browser.");
      return;
    }
    requesting.current = false;
    if (!mounted.current) {
      newStream.getTracks().forEach((track) => track.stop());
      return;
    }
    setAcquiring(false);
    stream.current = newStream;
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
    setPreviewUrl(null);
    chunks.current = [];
    setSeconds(0);
    try {
      const instance = new MediaRecorder(newStream);
      recorder.current = instance;
      instance.ondataavailable = (event) => {
        if (mounted.current && event.data.size > 0) chunks.current.push(event.data);
      };
      instance.onerror = () => {
        instance.onstop = null;
        instance.ondataavailable = null;
        recorder.current = null;
        releaseStream();
        if (mounted.current) {
          setRecording(false);
          setError("Perekaman terhenti. Coba rekam kembali.");
        }
      };
      instance.onstop = () => {
        recorder.current = null;
        releaseStream();
        if (!mounted.current) return;
        setRecording(false);
        const blob = new Blob(chunks.current, { type: instance.mimeType || chunks.current[0]?.type || "audio/webm" });
        if (!blob.size) {
          setError("Rekaman kosong. Coba rekam lagi minimal beberapa detik.");
          return;
        }
        audioUrl.current = URL.createObjectURL(blob);
        setPreviewUrl(audioUrl.current);
      };
      instance.start(250);
      setRecording(true);
      const startedAt = Date.now();
      recordTimer.current = setInterval(() => {
        const elapsed = Math.min(30, Math.floor((Date.now() - startedAt) / 1000));
        if (mounted.current) setSeconds(elapsed);
        if (elapsed >= 30) {
          if (instance.state !== "inactive") instance.stop();
          releaseStream();
        }
      }, 250);
    } catch {
      recorder.current = null;
      releaseStream();
      setRecording(false);
      setError("Format rekaman tidak didukung browser ini. Gunakan pengenalan suara atau ketik jawaban.");
    }
  };

  return (
    <section className="speaking-practice">
      <h3>Giliran kamu berbicara</h3>
      <p className="hanzi" lang="zh-CN">{text}</p>
      <p className="pinyin">{pinyin}</p>
      <p>{meaning}</p>
      <p className="subtle">Ucapkan kalimat ini. Hasil yang dibandingkan adalah teks, bukan skor pelafalan atau ketepatan nada.</p>
      <div className="row">
        {recognitionAvailable && (listening ? (
          <button className="btn secondary" type="button" onClick={stopListening}><Square size={16} /> Selesai bicara</button>
        ) : (
          <button className="btn primary" type="button" onClick={startListening} disabled={recording || acquiring}><Mic size={16} /> Ucapkan & cocokkan</button>
        ))}
        {recording ? (
          <button className="btn secondary" type="button" onClick={stopRecording}><Square size={16} /> Berhenti ({seconds}/30 dtk)</button>
        ) : (
          <button className="btn secondary" type="button" onClick={startRecording} disabled={listening || acquiring}><Mic size={16} /> {acquiring ? "Menunggu izin mikrofon…" : "Rekam untuk dengar ulang"}</button>
        )}
      </div>
      {listening && <p className="subtle" role="status">Mendengarkan Mandarin… Maksimal 30 detik.</p>}
      <p className="subtle">Rekaman dengar ulang hanya disimpan sementara di perangkat. Fitur “Ucapkan & cocokkan” dapat mengirim suara ke layanan pengenalan browser dan memerlukan internet.</p>
      {!recognitionAvailable && <p className="notice warning">Browser ini belum menyediakan pengenalan suara. Rekam dan dengarkan suaramu sendiri, atau ketik hanzi di bawah.</p>}
      {previewUrl && <div><p className="subtle">Dengarkan rekamanmu dan bandingkan dengan contoh.</p><audio controls src={previewUrl} aria-label="Rekaman latihan kamu" style={{ width: "100%" }} /></div>}
      {error && <p className="notice warning" role="alert">{error}</p>}
      <label className="field" htmlFor={inputId}>Ketik hasil latihan
        <textarea id={inputId} value={transcript} onChange={(event) => { setTranscript(event.target.value); setInputSource("manual"); setResult(null); }} lang="zh-CN" placeholder="Tulis jawaban dalam hanzi…" rows={2} disabled={listening} />
      </label>
      <button className="btn secondary" type="button" onClick={() => compare(transcript)} disabled={!transcript.trim() || listening}>Cocokkan teks</button>
      {result && <p className={`notice ${result === "different" ? "warning" : "success"}`} role="status">
        {result === "match" ? <><CheckCircle2 size={16} /> {inputSource === "voice" ? "Teks yang dikenali cocok dengan contoh." : "Teks yang kamu ketik cocok dengan contoh."} Bagus, lanjutkan latihan!</> : "Teks belum cocok. Dengarkan contoh lagi, perhatikan hanzi, lalu coba ulang. Tanda baca dan spasi diabaikan."}
      </p>}
    </section>
  );
}

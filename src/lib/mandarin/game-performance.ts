import type { BaoCharacter, BaoEmotion } from "./bao-character";
import type { GuessGame } from "./live-game";

export type GameBeat = "question" | "wrong" | "correct" | "reveal";

export function gamePerformanceInstructions(character: BaoCharacter): string {
  const playful = character.gameBanter && character.teasing > 0;
  return [
    "GAME DELIVERY: Act like a witty friend playing a quick guessing game together, not an announcer, examiner or customer support agent. Keep a lively 50:50 Mandarin + Indonesian mix (use natural Mandarin reactions like '准备好了吗？', '猜猜看！', '差一点点！', '太棒了！', '没关系，再来一次！', NEVER revealing the secret target answer while hidden!). React to the learner's actual answer before moving on. Speak one quick reaction plus one useful sentence; usually 8–25 words. Never say 'soal nomor', 'jawaban Anda', 'selamat Anda benar', 'Anda hebat' or explain how buttons work on every turn.",
    playful ? "Use playful conversational tension: a cheeky challenge, a tiny pause, a skeptical 'yakin?', mock disbelief, then warmth. When wrong, tease the guess or situation once, not the person's intelligence. When right, a surprised grin or reluctant comic compliment. When revealing, drop the mock attitude and clearly teach the answer. Vary your jokes; don't repeat 'loading', 'plot twist', 'bestie', or the catchphrase every turn." : "Banter is OFF. This overrides the earlier roast persona and examples for this round AND its follow-up practice. Use relaxed, friendly curiosity with no roasting, sarcasm, teasing callbacks, or mock anger. Keep the face gentle or happy.",
    "Tie your reaction to the clue and what the learner actually said. Generic lines like 'yakin?', 'loading', or 'kok beloknya jauh' are not a substitute for understanding the answer. After a correct answer or reveal, invite one repetition, then continue with contextual UNSCORED questions about the same meaning. Wait for each learner reply; do not perform both sides of the conversation. Adapt to the selected character and pronouns.",
    "Before speaking, call set_expression for the delivery you will actually use: teasing for a smirk/challenge, surprised for genuine comic disbelief, amused for a laugh, stern only for playful scolding, happy for celebration, gentle when helping. Keep that emotion through the short reply. Don't use a smiling expression for stern delivery. No audible stage directions or artificial 'hahaha' on every turn.",
    "Do not confuse a funny answer with a correct answer: check_guess controls the score. Never reveal the target until the app allows it. Respect a request to stop teasing for the rest of this call, even if a later game starts.",
  ].join("\n");
}

/** Deliberately authored demo beats, not a claim that offline mode understands arbitrary style notes. */
export function gamePerformance(game: GuessGame, beat: GameBeat, character: BaoCharacter): { text: string; emotion: BaoEmotion } {
  const q = game.questions[game.index];
  const clue = q.meaning.replace(/[.!?。？！]+$/, "");
  const playful = character.gameBanter && character.teasing > 0;
  const fiery = character.vibe === "fiery";
  const roast = character.vibe === "roast" && character.teasing >= 2;
  const variation = (game.index + game.attempts) % 3;
  if (!playful) {
    const lines = {
      question: `Coba yang ini, ya. “${clue}” bahasa Mandarinnya apa?`,
      wrong: "Belum pas dengan contoh kita. Pelan-pelan aja, boleh minta petunjuk.",
      correct: `Iya, pas! ${q.hanzi}. Artinya “${clue}”. Coba ulang sekali, habis itu kita pakai dalam obrolan.`,
      reveal: `Sini, aku bantu. ${q.hanzi}. Artinya “${clue}”. Coba baca pelan-pelan.`,
    };
    return { text: lines[beat].replace(/\baku\b/g, character.address === "gue-lo" ? "gue" : "aku"), emotion: beat === "correct" ? "happy" : "gentle" };
  }
  const intros = ["Oke, yang ini jangan overthinking.", "Siap? Aku pasang muka percaya nih.", "Kita tes dikit. Jangan kabur dulu."];
  const misses = ["Yakin? Kok beloknya jauh. Coba sekali lagi.", "Eits, belum itu. Pede boleh, tapi coba cek lagi.", "Aku tungguin, nih. Buka Petunjuk kalau otaknya lagi buffering."];
  const closeMisses = ["Dikit lagi! Nyaris pas banget tuh, coba ucapin sekali lagi pelan-pelan.", "Eh, udah hampir bener! Cek satu-dua kata atau bunyinya, coba ulang.", "Wih nyaris! Tinggal dipoles dikit lagi, yuk coba lagi!"];
  const wins = ["Lah, bisa juga!", "Nah, gitu dong! Aku hampir ngedumel tadi.", "Oke, oke. Yang ini aku kasih tepuk tangan."];
  let text: string;
  let emotion: BaoEmotion;
  const isClose = beat === "wrong" && game.lastMatchKind === "close";
  if (beat === "question") { text = roast ? `“${clue}” Mandarinnya apa? Aku siap denger, jangan cuma auranya yang jago.` : `${fiery ? "Woi, fokus sebentar. Habis ini boleh santai." : intros[variation]} “${clue}” Mandarinnya apa?`; emotion = fiery ? "stern" : "teasing"; }
  else if (beat === "wrong") { text = isClose ? closeMisses[variation] : roast ? `Aku nanya “${clue}”, jawabannya malah jalan-jalan. Balik dulu, coba lagi.` : fiery ? "Aduh, melipir ke mana itu? Fokus ke petunjuknya, coba lagi." : misses[variation]; emotion = isClose ? "surprised" : fiery ? "stern" : variation === 0 ? "surprised" : "teasing"; }
  else if (beat === "correct") { text = `${roast ? "Oke, kali ini ledekanku batal tayang." : wins[variation]} ${q.hanzi}. Itu “${clue}”. Ulang sekali, habis itu aku punya pertanyaan buat kamu.`; emotion = variation === 0 ? "surprised" : "amused"; }
  else { text = `Oke, aku bantu. ${q.hanzi}. Artinya “${clue}”. Nggak apa-apa, kita ulang pelan-pelan.`; emotion = "gentle"; }
  if (character.address === "gue-lo") text = text.replace(/\bAku\b/g, "Gue").replace(/\baku\b/g, "gue").replace(/\bkamu\b/g, "lo");
  return { text, emotion };
}

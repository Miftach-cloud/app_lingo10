/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS test runner intentionally uses a local TypeScript loader. */
// Focused regression tests, using the project's installed TypeScript compiler.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const cache = new Map();
function source(relative) {
  let file = path.resolve(root, relative);
  if (!path.extname(file)) file = fs.existsSync(file + ".ts") ? file + ".ts" : path.join(file, "index.ts");
  if (file.endsWith(".json")) return JSON.parse(fs.readFileSync(file, "utf8"));
  if (cache.has(file)) return cache.get(file).exports;
  const loadedModule = { exports: {} }; cache.set(file, loadedModule);
  const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  const localRequire = id => id.startsWith("@/") ? source("src/" + id.slice(2)) : id.startsWith(".") ? source(path.resolve(path.dirname(file), id)) : require(id);
  new Function("require", "module", "exports", compiled)(localRequire, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}
const character = source("src/lib/mandarin/bao-character.ts");
const { ProgressSchema } = source("src/lib/mandarin/progress.ts");
const { buildBaoLiveInstructions, GEMINI_TOOL_DECLARATIONS } = source("src/lib/mandarin/live-prompt.ts");
const { connectGeminiLiveSession, connectOpenAiRealtimeSession } = source("src/lib/mandarin/live-client.ts");
const callbacks = { onStateChange() {}, onAudioLevel() {}, onPhraseCard() {}, onHint() {}, onCaption() {}, onError() {} };
const token = { provider: "gemini", token: "test", model: "test", voice: "Aoede", instructions: "test", wsUrl: "wss://invalid.test", callsUrl: "https://invalid.test" };

(async () => {
  const { createGuessGame, normalizeGuess, checkGuess, gameInstruction } = source("src/lib/mandarin/live-game.ts");
  const { units } = source("src/content/mandarin/index.ts");
  for (const mode of ["word", "sentence"]) for (const unit of units) {
    const game = createGuessGame(mode, unit.id, () => 0.5);
    assert.ok(game.questions.length > 0 && game.questions.length <= 5);
    assert.equal(new Set(game.questions.map(q => q.hanzi)).size, game.questions.length);
    const wrong = checkGuess(game, "definitely wrong");
    assert.equal(wrong.correct, 0); assert.equal(wrong.status, "guessing");
    const correct = checkGuess(wrong, game.questions[0].hanzi);
    assert.equal(correct.correct, 1); assert.equal(correct.status, "correct");
    assert.equal(checkGuess(correct, game.questions[0].hanzi).correct, 1);
    assert.equal(checkGuess(game, game.questions[0].pinyin).correct, 1);
    assert.ok(!gameInstruction(game).includes(JSON.stringify(game.questions[0].hanzi)), "Question instructions must not expose the answer");
    assert.match(gameInstruction(game), /learner has NOT answered/);
    assert.equal(checkGuess({ ...game, status: "revealed" }, game.questions[0].hanzi).correct, 0);
  }
  assert.equal(normalizeGuess("Nǐ hǎo!"), normalizeGuess("ni3 hao3"));
  assert.equal(normalizeGuess("nǚ"), normalizeGuess("nv3"));
  assert.notEqual(normalizeGuess("nǚ"), normalizeGuess("nu"));
  assert.equal(normalizeGuess("你 好 。"), normalizeGuess("你好"));
  console.log("PASS: word/sentence games across every HSK unit, pinyin normalization, retry/reveal and duplicate scoring");
  const { gamePerformance, gamePerformanceInstructions } = source("src/lib/mandarin/game-performance.ts");
  const game = createGuessGame("word", "", () => .5);
  const lively = character.BaoCharacterSchema.parse({ vibe: "fiery", address: "gue-lo" });
  assert.equal(lively.liveAvatar, "woman");
  assert.equal(gamePerformance(game, "question", lively).emotion, "stern");
  assert.equal(gamePerformance(game, "reveal", lively).emotion, "gentle");
  assert.ok(!gamePerformance(game, "question", lively).text.includes(game.questions[0].hanzi));
  assert.ok(!gamePerformance(game, "wrong", lively).text.includes(game.questions[0].hanzi));
  assert.equal(gamePerformance(game, "wrong", { ...lively, teasing: 0 }).emotion, "gentle");
  assert.equal(gamePerformance(game, "question", { ...lively, gameBanter: false }).emotion, "gentle");
  assert.match(gamePerformanceInstructions(lively), /Before speaking, call set_expression/);
  const oldCharacter = character.BaoCharacterSchema.parse({ vibe: "meme", energy: 3, teasing: 2, address: "gue-lo", notes: "saved", catchphrase: "saved" });
  assert.equal(oldCharacter.liveAvatar, "woman"); assert.equal(oldCharacter.notes, "saved");
  assert.equal(character.BaoCharacterSchema.parse({ liveAvatar: "pet" }).liveAvatar, "woman");
  console.log("PASS: expressive game beats, gentle reveal, no answer leaks, opt-out and avatar migration");
  const { POST_GUESS_PRACTICE } = source("src/lib/mandarin/contextual-coaching.ts");
  const { MONEY_PHRASE, practicePreviewReply } = source("src/lib/mandarin/practice-preview.ts");
  const { gameResultInstruction, evaluateGuess } = source("src/lib/mandarin/live-game.ts");
  assert.equal(evaluateGuess(MONEY_PHRASE, "wo bu zhidao", "sentence").correct, false);
  let practice = { target: MONEY_PHRASE, step: "repeat" };
  let exchange = practicePreviewReply(practice, "wo bu zhidao", lively);
  assert.equal(exchange.state.step, "repeat");
  assert.match(exchange.reply.text, /tidak tahu/);
  assert.ok(!exchange.reply.text.includes("iPhone"));
  exchange = practicePreviewReply(exchange.state, "wo mei you qian", lively);
  assert.equal(exchange.state.step, "apply");
  assert.match(exchange.reply.text, /tas baru/);
  assert.ok(!exchange.reply.text.includes("Xiaomi"), "Wait for the learner before escalating");
  const afterYes = practicePreviewReply(exchange.state, "有", lively);
  const afterNo = practicePreviewReply(exchange.state, "没有", lively);
  assert.notEqual(afterYes.reply.text, afterNo.reply.text, "React differently to ownership and non-ownership");
  assert.equal(afterYes.reply.emotion, "surprised");
  assert.equal(afterNo.state.step, "callback");
  assert.match(afterNo.reply.text, /baju baru/);
  const thirdQuestion = practicePreviewReply(afterNo.state, "我没有钱", lively);
  assert.equal(thirdQuestion.state.step, "escalate");
  assert.match(thirdQuestion.reply.text, /iPhone/);
  assert.equal(practicePreviewReply(thirdQuestion.state, "我没有钱", lively).state.step, "done");
  const unknown = practicePreviewReply(exchange.state, "aku belum memutuskan", lively);
  assert.equal(unknown.state.step, "apply", "Do not treat unknown replies as saying no");
  for (const quiet of [{ ...lively, teasing: 0 }, { ...lively, gameBanter: false }]) {
    const response = practicePreviewReply(practice, MONEY_PHRASE.hanzi, quiet);
    assert.ok(!/iPhone|Xiaomi/.test(response.reply.text));
  }
  assert.equal(practicePreviewReply(exchange.state, "jangan ledek", lively).reply.emotion, "gentle");
  const settled = checkGuess(game, game.questions[0].hanzi);
  assert.ok(gameResultInstruction(settled, settled.lastAnswer, {text:"",emotion:"happy"}).includes(POST_GUESS_PRACTICE));
  assert.equal(checkGuess(settled, "没有").correct, settled.correct, "Follow-up conversation cannot change settled score");
  assert.equal(checkGuess(settled, game.questions[0].hanzi).correct, settled.correct, "Repeating the exact answer during follow-up cannot add a second point");
  const revealedRound = { ...game, status: "revealed", results: game.results.map((r, i) => (i === 0 ? "revealed" : r)) };
  assert.equal(checkGuess(revealedRound, game.questions[0].hanzi).correct, 0, "Repeating after reveal cannot award a point");
  assert.equal(checkGuess(revealedRound, "punya").status, "revealed", "Follow-up after reveal keeps status revealed");
  const tradRepeat = practicePreviewReply({ target: MONEY_PHRASE, step: "repeat" }, "oke 我沒有錢", lively);
  assert.equal(tradRepeat.state.step, "apply", "Preview repetition accepts Traditional Chinese and conversational wrapper");
  console.log("PASS: correction -> repetition -> contextual question -> answer-dependent callback; opt-out and settled score");
  const roast = character.videoStyleCharacter(character.BaoCharacterSchema.parse({ ...lively, favoriteTopic: "bakpao", notes: "Tetap sabar kalau bingung", liveAvatar: "pet" }));
  assert.equal(roast.vibe, "roast"); assert.equal(roast.teasing, 3); assert.equal(roast.energy, 3);
  assert.equal(roast.address, "gue-lo"); assert.equal(roast.liveAvatar, "woman"); assert.equal(roast.favoriteTopic, "bakpao");
  assert.equal(character.BaoCharacterSchema.parse({ vibe: "meme" }).favoriteTopic, "");
  assert.equal(character.BaoCharacterSchema.safeParse({ favoriteTopic: "a".repeat(161) }).success, false);
  const spicyNo = practicePreviewReply(exchange.state, "我没有钱", roast);
  const mildNo = practicePreviewReply(exchange.state, "我没有钱", { ...roast, teasing: 1 });
  assert.notEqual(spicyNo.reply.text, mildNo.reply.text);
  const declined = practicePreviewReply(exchange.state, "gak mau", roast);
  assert.equal(declined.state.lastReply, "declines");
  assert.ok(!declined.reply.text.includes("fiksi"), "Declining a purchase must not be equated with lacking money");
  assert.equal(practicePreviewReply(exchange.state, "punya dong", roast).state.lastReply, "funded");
  assert.equal(practicePreviewReply(exchange.state, "我没有钱", roast).state.lastReply, "noMoney");
  assert.equal(character.previewCharacterLine({ ...roast, teasing: 0 }, 1).emotion, "gentle");
  assert.equal(character.previewCharacterLine({ ...roast, gameBanter: false }, 1).emotion, "gentle");
  assert.match(gameInstruction(game, { ...roast, teasing: 0, gameBanter: false }), /Banter is OFF/);
  const favoritePrompt = buildBaoLiveInstructions({ petName: "Bao", personality: "cheerful", coachLang: "id", topicId: "daily", character: roast });
  assert.match(favoritePrompt, /bakpao/); assert.match(favoritePrompt, /ROAST RHYTHM/);
  assert.match(favoritePrompt, /BAO_TYPED_MESSAGE/);
  assert.match(favoritePrompt, /not.*translation/i);
  assert.equal(character.isSoftenRequest("udah jangan toxic, tenang aja"), true);
  assert.equal(character.isSoftenRequest("jangan ledek dulu"), true);
  assert.equal(character.isSoftenRequest("我没有钱"), false);
  assert.equal(character.isVideoStyleCharacter(roast), true);
  assert.equal(character.isVideoStyleCharacter(lively), false);
  const { LIVE_OPENING_PHRASES, pickRandomOpeningPhrase } = source("src/lib/mandarin/live-openings.ts");
  assert.ok(LIVE_OPENING_PHRASES.length >= 25, "Need a rich pool of everyday opening phrases");
  const seenOpenings = [];
  for (let i = 0; i < 10; i++) {
    const picked = pickRandomOpeningPhrase({ topicId: "onboarding", excludeHanzi: seenOpenings });
    assert.ok(!seenOpenings.includes(picked.hanzi), `Opening phrase repeated back-to-back: ${picked.hanzi}`);
    seenOpenings.push(picked.hanzi);
  }
  assert.equal(new Set(seenOpenings).size, 10, "10 consecutive calls must produce 10 distinct opening phrases");
  const sleepPhrase = LIVE_OPENING_PHRASES.find((p) => p.hanzi === "我要睡觉");
  assert.ok(sleepPhrase, "Sleep phrase exists in pool");
  let challengeState = { target: { id: "open", hanzi: sleepPhrase.hanzi, pinyin: sleepPhrase.pinyin, meaning: sleepPhrase.meaning }, step: "challenge", opening: sleepPhrase };
  let stepRes = practicePreviewReply(challengeState, "tidak tahu", roast);
  assert.equal(stepRes.state.step, "repeat", "Saying tidak tahu on challenge moves to repeat");
  assert.ok(stepRes.reply.text.includes(sleepPhrase.hanzi), "Teaches the target phrase after tidak tahu");
  stepRes = practicePreviewReply(stepRes.state, sleepPhrase.hanzi, roast);
  assert.equal(stepRes.state.step, "apply", "Repeating moves to escalation beat 1");
  stepRes = practicePreviewReply(stepRes.state, sleepPhrase.hanzi, roast);
  assert.equal(stepRes.state.step, "callback");
  stepRes = practicePreviewReply(stepRes.state, sleepPhrase.hanzi, roast);
  assert.equal(stepRes.state.step, "escalate");
  stepRes = practicePreviewReply(stepRes.state, sleepPhrase.hanzi, roast);
  assert.equal(stepRes.state.step, "done");
  assert.equal(stepRes.reply.emotion, "amused", "Lands punchline with amused emotion");
  const round1 = createGuessGame("word", "", () => 0.3);
  const round2 = createGuessGame("word", "", () => 0.3, round1.questions.map((q) => q.hanzi));
  assert.ok(round2.questions.every((q) => !round1.questions.some((prev) => prev.hanzi === q.hanzi)), "Consecutive guess rounds must avoid repeating previous questions");
  const liveCompSrc = fs.readFileSync(path.join(root, "src/components/mandarin/live-companion.tsx"), "utf8");
  assert.ok(!liveCompSrc.includes("bao-scene-picker") && !liveCompSrc.includes("Mulai adegan"), "3-option scene picker must be completely removed from Live Call");
  for (const vibe of character.BAO_VIBES) {
    const formatted = character.formatVibeSample(vibe, "Zhao Lusi");
    assert.ok(!/\bBao\b/i.test(formatted), `Vibe ${vibe.id} sample leaked Bao: ${formatted}`);
  }
  const fieryLine = character.previewCharacterLine({ ...lively, vibe: "fiery" }, 1, "Zhao Lusi");
  assert.ok(fieryLine.text.includes("Zhao Lusi") && !/\bBao\b/i.test(fieryLine.text));
  const zhaoPrompt = buildBaoLiveInstructions({ petName: "Zhao Lusi", personality: "cheerful", coachLang: "id", topicId: "daily", character: lively, openingPhrase: LIVE_OPENING_PHRASES[0] });
  assert.ok(zhaoPrompt.includes("Zhao Lusi") && !/\bBao\b/.test(zhaoPrompt), "Live prompt must not leak hardcoded Bao when renamed");
  assert.match(zhaoPrompt, /DO NOT call show_phrase_card yet/);
  assert.match(zhaoPrompt, /我没有钱/);
  assert.match(gameResultInstruction(settled, settled.lastAnswer, { text: "", emotion: "gentle" }, true), /Banter is OFF/);
  console.log("PASS: roast preset, favorite migration, intensity, purchase intention, and opt-out");
  const legacy = { version: 1, pet: { name: "Mei", species: "dragon", color: "lavender", accessory: "headphones" }, reviews: { a: { box: 2, due: 7, seen: 3, correct: 2 } }, bookmarks: ["a"], activities: { "2026-12-01": 1 }, sessions: [], xp: 242, dailyGoal: 10 };
  const migrated = ProgressSchema.parse(legacy);
  assert.deepEqual(migrated.reviews, legacy.reviews);
  assert.equal(migrated.xp, 242);
  assert.equal(migrated.pet.name, "Mei");
  assert.deepEqual(migrated.pet.character, character.DEFAULT_CHARACTER);
  for (const vibe of character.BAO_VIBES) {
    const config = character.BaoCharacterSchema.parse({ vibe: vibe.id, teasing: 0, address: "gue-lo", notes: "Prefer short technology analogies", catchphrase: "Bao melihat." });
    const prompt = buildBaoLiveInstructions({ petName: "Bao", personality: "cheerful", coachLang: "id", topicId: "food", character: config });
    assert.match(prompt, /NO teasing/);
    assert.match(prompt, /gue-lo/);
    assert.match(prompt, /short technology analogies/);
    assert.match(prompt, /set_expression/);
    assert.match(prompt, /Bao melihat/);
    assert.ok(character.BAO_EMOTIONS.includes(character.previewCharacterLine(config, 1).emotion));
  }
  assert.equal(character.BaoCharacterSchema.safeParse({ energy: 99 }).success, false);
  assert.equal(character.BaoCharacterSchema.safeParse({ notes: "x".repeat(601) }).success, false);
  assert.ok(GEMINI_TOOL_DECLARATIONS.some(t => t.name === "set_expression"));
  console.log("PASS: legacy progress migration, character settings, prompts, expression declaration");

  for (const connect of [connectGeminiLiveSession, connectOpenAiRealtimeSession]) {
    let release; let stopped = false;
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: () => new Promise(r => { release = r; }) } } });
    const abort = new AbortController();
    const pending = connect(token, callbacks, abort.signal);
    abort.abort();
    release({ getTracks: () => [{ stop: () => { stopped = true; } }] });
    await assert.rejects(pending, { name: "AbortError" });
    assert.equal(stopped, true, "Late microphone permission must release its track");
  }
  console.log("PASS: cancelling either provider while awaiting microphone permission releases late tracks");

  let stopped = false; let closedContexts = 0;
  const track = { stop() { stopped = true; } };
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } } });
  globalThis.AudioContext = class {
    currentTime = 0;
    audioWorklet = { addModule: async () => { throw new Error("worklet unavailable"); } };
    createGain() { return { connect() {}, gain: { value: 1 } }; }
    createAnalyser() { return { connect() {}, fftSize: 256 }; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    async close() { closedContexts++; }
  };
  await assert.rejects(connectGeminiLiveSession(token, callbacks), /worklet unavailable/);
  assert.equal(stopped, true); assert.equal(closedContexts, 2);
  console.log("PASS: failed audio initialization closes both audio contexts and microphone");

  stopped = false; let peerClosed = false; let dataClosed = false;
  globalThis.document = { createElement: () => ({ pause() {}, srcObject: null }) };
  globalThis.RTCPeerConnection = class {
    addTrack() {}
    createDataChannel() { return { close() { dataClosed = true; } }; }
    async createOffer() { return { sdp: "test" }; }
    async setLocalDescription() {}
    close() { peerClosed = true; }
  };
  globalThis.fetch = async () => { throw new Error("signaling offline"); };
  await assert.rejects(connectOpenAiRealtimeSession(token, callbacks), /signaling offline/);
  assert.ok(stopped && peerClosed && dataClosed);
  console.log("PASS: failed WebRTC signaling closes peer, channel and microphone");
})().catch(error => { console.error(error); process.exitCode = 1; });

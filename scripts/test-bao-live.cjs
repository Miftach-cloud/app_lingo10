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
  assert.equal(character.BaoCharacterSchema.parse({ liveAvatar: "pet" }).liveAvatar, "pet");
  console.log("PASS: expressive game beats, gentle reveal, no answer leaks, opt-out and avatar migration");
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

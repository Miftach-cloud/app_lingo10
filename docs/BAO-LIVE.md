# Bao Live

Live Call lives at `/live`. The room has a focused character stage, live captions, a Mandarin phrase card, optional hints and session notes, keyboard replies, push-to-talk (pointer or Space), speaker mute, and an end-call summary. Appearance remains configurable at `/pet`.

## Character settings

The six live styles are Bestie, Meme lord, Ngeledek, Galak sayang, Toxic bercanda, and Racikan lo. **Pakai gaya video** explicitly selects Toxic bercanda, energy 3, teasing 3, gue–lo, and enabled banter while keeping the avatar and written preferences. Expand **Racik kepribadian** to choose energy, teasing intensity (including off), pronouns, a 600-character description, a catchphrase, and a 160-character favorite topic. The favorite can trigger a short enthusiastic detour when relevant; it never replaces a vocabulary definition. Settings persist under `pet.character`; older records receive defaults without resetting reviews or XP. Changes apply on the next call.

Live rooms default to the female illustrated portrait in `public/images/bao-girl`. **Karakter perempuan / Pet pilihanmu** changes the room avatar without overwriting the existing pet appearance. The portrait inherits the pet's accent color and supports flower/headphone accents. Six expression portraits change the eyes, brows and mouth; listening and thinking use a gentler face and state indicators. Semantic expression cues are staged for spoken playback. A masked speaking-mouth layer follows measured audio energy while preserving the selected eyes and brows (not phoneme-level lip sync); Gemini measures playback audio rather than the arrival of buffered chunks. Decorative head motion respects reduced-motion preferences.

Live instructions override the base pet's social tone while retaining its voice preset. The silent `set_expression` tool drives happy, amused, teasing, stern, surprised, and gentle faces. Teasing is playful; requests to stop or soften are part of the live conversation instructions. These are model instructions, so exact phrasing and performance can vary.

## Guessing games

During a connected call, select **Tebak kata** or **Tebak kalimat**. Each round draws up to five unique vocabulary words or example sentences from the existing HSK data, respecting the selected unit. Bao gives the Indonesian meaning and asks for Mandarin. The answer card and ordinary phrase hints are hidden during the question; **Ide** gives a limited pronunciation clue. **Buka jawaban** reveals the answer without awarding a point.

Hanzi and pinyin (tone marks, tone numbers, or unmarked) are accepted. Answers are matched to the dataset example after whitespace/punctuation normalization; alternative translations are not automatically accepted. Typed answers are checked directly; live spoken answers use the `check_guess` tool, whose app-computed result is returned to Bao. Round IDs reject stale checks and completed questions cannot award points twice. Next advances explicitly. Completing the round saves its score in history. Ending a call or leaving a game discards an unfinished round.

Local demo supports the same games and scoring with example feedback. Native AI can respond in the chosen character. Control prompts stay out of the visible transcript.

**Celetukan & latihan nyambung** adds contextual humor to a teach → repeat → apply → follow-up conversation. Native AI corrects the actual phrase, waits for a repetition, then asks one related situational question at a time. It adapts its next question to the learner's answer and respects teasing intensity zero or requests to stop. A correct or revealed game answer now continues into optional, unscored practice; the inline reply field remains available and Next can skip practice. No follow-up can award another point for the settled round.

The money example distinguishes 我不知道 (I don't know) from 我没有钱 (I have no money). After a correct repetition it asks about wanting to buy items: a bag, clothes, then a phone or car. Reusing the target is accepted as a contextual answer, not a reason to restart repetition. Local demo distinguishes no money, purchase interest, declining, and available funds; unknown input does not advance the scripted scene. Native AI generalizes this rhythm, uses callbacks, and can respond to the learner roasting Bao back. The current phrase, selected pronouns and expression cues stay attached to the response. Starting a new game/round or call resets demo practice state.

During native calls, **Mulai adegan** offers Dompet menangis, Bao lagi bucin, and Kaum rebahan. These send visible learner requests to start a connected multi-turn scene. Local demo offers only its supported authored money scene. All native scene wording and emotional delivery are model-dependent; exact lines are not guaranteed. Banter off or teasing zero overrides the roast persona, and requests to stop soften the current call.

Three Instagram references were subsequently accessible through browser frames and subtitles: `DgAaJi3zT0x`, `DfRARfdvxMv`, and `DdW2eRcPu4j`. They show topic-related comic escalation and callbacks; audio delivery was not assessed directly. `DgJWa9Rh4JQ` remained age-restricted. The implementation uses original dialogue, not a transcription or a claim to reproduce the edited reels exactly.

## Voice connection

- Gemini uses ephemeral credentials and native streamed audio. The default is `gemini-3.1-flash-live-preview`; `GEMINI_LIVE_MODEL` can override it. The previous 2.5 native-audio model intermittently closed with 1011 during testing. The newer model passed greeting, typed follow-up with streamed audio, expression, phrase/hint, and tone-softening checks. Do not force `thinkingBudget: 0`; newer Live models use different thinking options.
- OpenAI Realtime remains supported when configured. Its transport has cancellation and signaling-failure cleanup regression tests; an actual OpenAI voice session was not tested in this environment.
- Without an AI key, clearly labeled local demo responses remain available. Freeform character interpretation and native emotional delivery require a live provider. Demo TTS is not equivalent to native live audio.
- Ending/unmounting aborts pending token requests, rejects late microphone access, stops tracks, closes audio contexts, and ignores callbacks from a cancelled call. Browser microphone permission and an internet connection are required for real voice input.

## Validation

Run `node scripts/test-bao-live.cjs`, `npm run lint`, and `npm run build`.

The regression runner checks legacy progress migration, style bounds and prompt propagation, late microphone permission cancellation for both providers, Gemini audio initialization failure cleanup, and OpenAI signaling failure cleanup. Browser QA uses an isolated profile and synthetic microphone tracks; it does not validate physical microphone quality or human listening quality. A synthesized `你好，我叫小明。` sample passed through push-to-talk and received a matching transcript and spoken response. Real Gemini audio/transcripts and tool events were received, including a custom teasing response that changed to `gentle` when asked to stop.

Reference video: `Ref/Tenmin Contoh.mp4` (visual layout reviewed locally). The existing female portrait assets and optional Bao pet avatar are retained. HSK content files were not edited by this change.

Portrait QA at 390 × 844 verified a real Gemini greeting, incorrect typed guess, and answer reveal with synthetic microphone input. The received expression sequence was stern → teasing → stern → gentle. Across 268 speaking samples the active face matched its semantic emotion, while the mouth overlay varied with playback energy. No horizontal overflow was observed; ending the call stopped the microphone track. This checks rendering and transport, not human listening quality or phoneme accuracy.

API references: [Google Live API capabilities](https://ai.google.dev/gemini-api/docs/live-guide), [OpenAI Realtime conversations](https://developers.openai.com/api/docs/guides/realtime-conversations).

The roast feature was tested with a real Gemini session and synthetic microphone input at 390 × 844: one-click preset applied gue–lo / energy 3 / teasing 3, the money scene advanced from repetition to a branded bag and an exaggerated island/helicopter question, a learner clapback received a self-roast tied to that scene, and the configured drama/bakpao favorite appeared after the correct 女朋友 definition. A request to stop switched the reply and face to gentle. Follow-up input after revealing 饺子 remained available without awarding a point. Transcripts and expression cues were inspected; exact voice quality was not judged by ear.

# Bao Live

Live Call lives at `/live`. The room has a focused character stage, live captions, a Mandarin phrase card, optional hints and session notes, keyboard replies, push-to-talk (pointer or Space), speaker mute, and an end-call summary. Appearance remains configurable at `/pet`.

## Character settings

The five live styles are Bestie, Meme lord, Ngeledek, Galak sayang, and Racikan lo. Expand **Racik kepribadian** to choose energy, teasing intensity (including off), aku–kamu / gue–lo, a 600-character description, and a catchphrase. Settings persist under the existing progress record as `pet.character`; older records receive defaults without resetting reviews or XP. Changes apply on the next call.

Live instructions override the base pet's social tone while retaining its voice preset. The silent `set_expression` tool drives happy, amused, teasing, stern, surprised, and gentle faces. Teasing is playful; requests to stop or soften are part of the live conversation instructions. These are model instructions, so exact phrasing and performance can vary.

## Voice connection

- Gemini uses ephemeral credentials and native streamed audio. The default is `gemini-3.1-flash-live-preview`; `GEMINI_LIVE_MODEL` can override it. The previous 2.5 native-audio model intermittently closed with 1011 during testing. The newer model passed greeting, typed follow-up with streamed audio, expression, phrase/hint, and tone-softening checks. Do not force `thinkingBudget: 0`; newer Live models use different thinking options.
- OpenAI Realtime remains supported when configured. Its transport has cancellation and signaling-failure cleanup regression tests; an actual OpenAI voice session was not tested in this environment.
- Without an AI key, clearly labeled local demo responses remain available. Freeform character interpretation and native emotional delivery require a live provider. Demo TTS is not equivalent to native live audio.
- Ending/unmounting aborts pending token requests, rejects late microphone access, stops tracks, closes audio contexts, and ignores callbacks from a cancelled call. Browser microphone permission and an internet connection are required for real voice input.

## Validation

Run `node scripts/test-bao-live.cjs`, `npm run lint`, and `npm run build`.

The regression runner checks legacy progress migration, style bounds and prompt propagation, late microphone permission cancellation for both providers, Gemini audio initialization failure cleanup, and OpenAI signaling failure cleanup. Browser QA uses an isolated profile and synthetic microphone tracks; it does not validate physical microphone quality or human listening quality. Real Gemini audio/transcripts and tool events were received, including a custom teasing response that changed to `gentle` when asked to stop.

Reference video: `Ref/Tenmin Contoh.mp4` (visual layout reviewed locally). Original Bao SVG retained and extended; no Tenmin artwork copied. HSK content files were not edited by this change.

API references: [Google Live API capabilities](https://ai.google.dev/gemini-api/docs/live-guide), [OpenAI Realtime conversations](https://developers.openai.com/api/docs/guides/realtime-conversations).

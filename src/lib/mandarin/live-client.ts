"use client";

import {
  GEMINI_TOOL_DECLARATIONS,
  LIVE_TOOL_SCHEMAS,
  type LiveHint,
  type LivePhraseCard,
} from "@/lib/mandarin/live-prompt";

import { BAO_EMOTIONS, type BaoEmotion } from "./bao-character";
import type { LiveOpeningPhrase } from "./live-openings";

export type LiveSessionState =
  | "idle"
  | "connecting"
  | "ready"
  | "listening"
  | "thinking"
  | "speaking"
  | "error";

export interface LiveCaptionEvent {
  role: "assistant" | "user";
  text: string;
  isDelta: boolean;
}

export interface LiveSessionCallbacks {
  onStateChange: (state: LiveSessionState) => void;
  onAudioLevel: (level: number) => void;
  onPhraseCard: (card: LivePhraseCard) => void;
  onHint: (hint: LiveHint) => void;
  onExpression?: (emotion: BaoEmotion) => void;
  onGuess?: (roundId: string, answer: string) => Record<string, unknown>;
  onTurnComplete?: () => void;
  onCaption: (event: LiveCaptionEvent) => void;
  onError: (message: string) => void;
}

export interface RealtimeVoiceController {
  provider: "gemini" | "openai";
  startTalking: () => void;
  stopTalking: () => void;
  sendText: (text: string, options?: { silent?: boolean }) => void;
  setMuted: (muted: boolean) => void;
  disconnect: () => void;
}

export interface GeminiTokenPayload {
  provider: "gemini";
  token: string;
  wsUrl: string;
  model: string;
  voice: string;
  instructions: string;
  openingPhrase?: LiveOpeningPhrase;
}

export interface OpenAiTokenPayload {
  provider: "openai";
  token: string;
  callsUrl: string;
  model: string;
  voice: string;
  instructions: string;
  openingPhrase?: LiveOpeningPhrase;
}

function downsampleTo16kPcm16(
  input: Float32Array,
  inputSampleRate: number,
): Int16Array {
  const targetRate = 16_000;
  if (inputSampleRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / targetRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const pos = i * ratio;
    const index = Math.floor(pos);
    const frac = pos - index;
    const sample0 = input[index] ?? 0;
    const sample1 = input[Math.min(index + 1, input.length - 1)] ?? sample0;
    const interpolated = sample0 + (sample1 - sample0) * frac;
    const clamped = Math.max(-1, Math.min(1, interpolated));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }

  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToFloat32Pcm(base64: string): {
  samples: Float32Array;
  rms: number;
} {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(
    bytes.buffer,
    bytes.byteOffset,
    Math.floor(bytes.byteLength / 2),
  );
  const float32 = new Float32Array(pcm16.length);
  let sumSq = 0;
  for (let i = 0; i < pcm16.length; i++) {
    const val = pcm16[i] / (pcm16[i] < 0 ? 0x8000 : 0x7fff);
    float32[i] = val;
    sumSq += val * val;
  }
  const rms = pcm16.length ? Math.sqrt(sumSq / pcm16.length) : 0;
  return { samples: float32, rms };
}

function computeRms(samples: Float32Array): number {
  if (!samples.length) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  return Math.min(1, Math.sqrt(sumSq / samples.length) * 3.5);
}

function parseToolPayload(
  name: string,
  args: Record<string, unknown> | undefined,
  callbacks: LiveSessionCallbacks,
) {
  if (!args) return;
  if (name === "check_guess") {
    const answer = typeof args.answer === "string" ? args.answer : "";
    const roundId =
      typeof args.roundId === "string"
        ? args.roundId
        : typeof args.roundId === "number"
          ? String(args.roundId)
          : "";
    if (!answer.trim() || answer.length > 500) return { error: "Invalid guess" };
    return callbacks.onGuess?.(roundId, answer) ?? { error: "No active game" };
  }
  if (name === "set_expression" && BAO_EMOTIONS.includes(args.emotion as BaoEmotion)) {
    callbacks.onExpression?.(args.emotion as BaoEmotion);
  } else if (name === "show_phrase_card") {
    const hanzi = typeof args.hanzi === "string" ? args.hanzi.trim() : "";
    const pinyin = typeof args.pinyin === "string" ? args.pinyin.trim() : "";
    const meaning = typeof args.meaning === "string" ? args.meaning.trim() : "";
    if (hanzi) {
      callbacks.onPhraseCard({ hanzi, pinyin, meaning });
    }
  } else if (name === "update_hint") {
    const hanzi = typeof args.hanzi === "string" ? args.hanzi.trim() : "";
    const pinyin = typeof args.pinyin === "string" ? args.pinyin.trim() : "";
    const meaning = typeof args.meaning === "string" ? args.meaning.trim() : "";
    const note = typeof args.note === "string" ? args.note.trim() : undefined;
    if (hanzi) {
      callbacks.onHint({ hanzi, pinyin, meaning, note });
    }
  }
}

const PCM_WORKLET_CODE = `
class LingoPcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = [];
    this._chunkSize = 2048;
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      const channel = input[0];
      for (let i = 0; i < channel.length; i++) {
        this._buffer.push(channel[i]);
      }
      if (this._buffer.length >= this._chunkSize) {
        const chunk = new Float32Array(this._buffer.splice(0, this._chunkSize));
        this.port.postMessage(chunk, [chunk.buffer]);
      }
    }
    return true;
  }
}
registerProcessor("lingo-pcm-capture", LingoPcmCaptureProcessor);
`;

export async function connectGeminiLiveSession(
  config: GeminiTokenPayload,
  callbacks: LiveSessionCallbacks,
  signal?: AbortSignal,
): Promise<RealtimeVoiceController> {
  signal?.throwIfAborted();
  callbacks.onStateChange("connecting");

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  if (signal?.aborted) { stream.getTracks().forEach(t => t.stop()); signal.throwIfAborted(); }
  const captureCtx = new AudioContext();
  const playbackCtx = new AudioContext({ sampleRate: 24_000 });
  const playbackGain = playbackCtx.createGain();
  playbackGain.connect(playbackCtx.destination);
  const playbackAnalyser = playbackCtx.createAnalyser();
  playbackAnalyser.fftSize = 256;
  playbackAnalyser.connect(playbackGain);
  const playbackSamples = new Float32Array(playbackAnalyser.fftSize);
  let playbackMeterRaf: number | null = null;

  let closed = false;
  let isHolding = false;
  let nextPlayTime = 0;
  let playbackIdleTimer: ReturnType<typeof setTimeout> | null = null;
  let newAssistantTurn = true;
  let newUserTurn = true;
  const activeSources = new Set<AudioBufferSourceNode>();

  let ws: WebSocket | null = null;
  let workletNode: AudioWorkletNode | null = null;
  let fallbackProcessor: ScriptProcessorNode | null = null;
  let micSource: MediaStreamAudioSourceNode | null = null;

  let smoothedPlaybackLevel = 0;
  let lastLevelEmitAt = 0;
  let speakingNotified = false;

  const stopPlayback = () => {
    if (playbackMeterRaf !== null) cancelAnimationFrame(playbackMeterRaf);
    playbackMeterRaf = null;
    smoothedPlaybackLevel = 0;
    speakingNotified = false;
    if (playbackIdleTimer) {
      clearTimeout(playbackIdleTimer);
      playbackIdleTimer = null;
    }
    for (const src of activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped source
      }
    }
    activeSources.clear();
    nextPlayTime = playbackCtx.currentTime;
    callbacks.onAudioLevel(0);
  };

  const startPlaybackMeter = () => {
    if (playbackMeterRaf !== null) return;
    const tick = (nowMs: number) => {
      if (closed || !activeSources.size) {
        playbackMeterRaf = null;
        smoothedPlaybackLevel = 0;
        speakingNotified = false;
        callbacks.onAudioLevel(0);
        return;
      }
      if (!isHolding) {
        playbackAnalyser.getFloatTimeDomainData(playbackSamples);
        const raw = computeRms(playbackSamples);
        const coeff = raw > smoothedPlaybackLevel ? 0.36 : 0.16;
        smoothedPlaybackLevel += (raw - smoothedPlaybackLevel) * coeff;
        if (!speakingNotified) {
          speakingNotified = true;
          callbacks.onStateChange("speaking");
        }
        if (nowMs - lastLevelEmitAt >= 32) {
          lastLevelEmitAt = nowMs;
          callbacks.onAudioLevel(smoothedPlaybackLevel);
        }
      }
      playbackMeterRaf = requestAnimationFrame(tick);
    };
    playbackMeterRaf = requestAnimationFrame(tick);
  };

  const schedulePlaybackChunk = (base64Audio: string) => {
    if (closed || isHolding) return;
    if (playbackCtx.state === "suspended") {
      void playbackCtx.resume();
    }
    const { samples } = base64ToFloat32Pcm(base64Audio);
    if (!samples.length) return;

    const now = playbackCtx.currentTime;
    const isFreshBurst = activeSources.size === 0 || nextPlayTime < now + 0.01;
    if (isFreshBurst) {
      // 60ms jitter cushion prevents micro-stutters on network bursts, with a 2ms fade-in to avoid clicks.
      nextPlayTime = now + 0.06;
      const ramp = Math.min(48, samples.length);
      for (let i = 0; i < ramp; i++) {
        samples[i] *= i / ramp;
      }
    }

    const audioBuffer = playbackCtx.createBuffer(1, samples.length, 24_000);
    audioBuffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);

    const source = playbackCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(playbackAnalyser);

    source.onended = () => {
      activeSources.delete(source);
    };
    activeSources.add(source);
    source.start(nextPlayTime);
    nextPlayTime += audioBuffer.duration;

    // Measure audio at playback time, not when a future chunk arrives.
    startPlaybackMeter();

    const remainingMs = Math.max(120, (nextPlayTime - playbackCtx.currentTime) * 1000 + 180);
    if (playbackIdleTimer) clearTimeout(playbackIdleTimer);
    playbackIdleTimer = setTimeout(() => {
      if (closed || isHolding) return;
      smoothedPlaybackLevel = 0;
      speakingNotified = false;
      callbacks.onAudioLevel(0);
      callbacks.onStateChange("ready");
    }, remainingMs);
  };

  const handleMicSamples = (samples: Float32Array) => {
    if (closed || !isHolding || !ws || ws.readyState !== WebSocket.OPEN) return;
    callbacks.onAudioLevel(computeRms(samples));
    const pcm16 = downsampleTo16kPcm16(samples, captureCtx.sampleRate);
    const base64 = bytesToBase64(
      new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength),
    );
    ws.send(
      JSON.stringify({
        realtimeInput: {
          audio: {
            mimeType: "audio/pcm;rate=16000",
            data: base64,
          },
        },
      }),
    );
  };

  const cleanup = () => {
    if (closed) return;
    closed = true;
    signal?.removeEventListener("abort", cleanup);
    isHolding = false;
    stopPlayback();

    try {
      workletNode?.disconnect();
      fallbackProcessor?.disconnect();
      micSource?.disconnect();
    } catch {
      // Ignore disconnect errors
    }

    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore stop errors
      }
    });

    if (ws && ws.readyState <= WebSocket.OPEN) {
      try {
        ws.close();
      } catch {
        // Ignore ws close errors
      }
    }
    ws = null;

    void captureCtx.close().catch(() => {});
    void playbackCtx.close().catch(() => {});
  };

  signal?.addEventListener("abort", cleanup, { once: true });
  if (signal?.aborted) { cleanup(); signal.throwIfAborted(); }
  try {
  // Setup mic capture node (prefer AudioWorklet, fall back gracefully)
  micSource = captureCtx.createMediaStreamSource(stream);
  if (captureCtx.audioWorklet) {
    const workletBlob = new Blob([PCM_WORKLET_CODE], {
      type: "application/javascript",
    });
    const workletUrl = URL.createObjectURL(workletBlob);
    try {
      await captureCtx.audioWorklet.addModule(workletUrl);
      signal?.throwIfAborted();
      workletNode = new AudioWorkletNode(captureCtx, "lingo-pcm-capture");
      workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (event.data) handleMicSamples(event.data);
      };
      micSource.connect(workletNode);
    } finally {
      URL.revokeObjectURL(workletUrl);
    }
  } else {
    fallbackProcessor = captureCtx.createScriptProcessor(2048, 1, 1);
    fallbackProcessor.onaudioprocess = (event) => {
      handleMicSamples(event.inputBuffer.getChannelData(0));
    };
    const silentGain = captureCtx.createGain();
    silentGain.gain.value = 0;
    micSource.connect(fallbackProcessor);
    fallbackProcessor.connect(silentGain);
    silentGain.connect(captureCtx.destination);
  }

  } catch (error) { cleanup(); throw error; }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const url = `${config.wsUrl}?access_token=${encodeURIComponent(config.token)}`;
    const socket = new WebSocket(url);
    ws = socket;

    const connectTimeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(new Error("Koneksi ke Gemini Live API kehabisan waktu."));
      }
    }, 15_000);

    socket.onopen = () => {
      const modelPath = config.model.startsWith("models/")
        ? config.model
        : `models/${config.model}`;

      socket.send(
        JSON.stringify({
          setup: {
            model: modelPath,
            generationConfig: {
              responseModalities: ["AUDIO"],
              // Use the model default; thinkingBudget is not supported by newer Live models.
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: config.voice,
                  },
                },
              },
            },
            systemInstruction: {
              parts: [{ text: config.instructions }],
            },
            realtimeInputConfig: {
              automaticActivityDetection: {
                disabled: true,
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [
              {
                functionDeclarations: GEMINI_TOOL_DECLARATIONS,
              },
            ],
          },
        }),
      );
    };

    socket.onmessage = async (event) => {
      if (closed) return;
      let rawText = "";
      try {
        rawText =
          typeof event.data === "string"
            ? event.data
            : event.data instanceof Blob
              ? await event.data.text()
              : "";
      } catch {
        return;
      }
      if (!rawText) return;

      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        return;
      }

      if ("setupComplete" in msg && !settled) {
        settled = true;
        clearTimeout(connectTimeout);
        callbacks.onStateChange("thinking");
        // Trigger a fresh, organic opening challenge in character (without spoiling the answer yet)
        socket.send(
          JSON.stringify({
            clientContent: {
              turns: [
                {
                  role: "user",
                  parts: [
                    {
                      text: "Start our live voice chat naturally right now in a lively 50:50 Mandarin and Indonesian mix (in your bright youthful voice)! Follow your SESSION OPENER instructions: greet briefly in Mandarin + Indonesian and ask me how to say this session's opening phrase in Mandarin. DO NOT reveal the Mandarin answer or call show_phrase_card yet — wait for me to try or say I don't know.",
                    },
                  ],
                },
              ],
              turnComplete: true,
            },
          }),
        );
        resolve();
        return;
      }

      // Handle tool calls (floating phrase card + hint updates)
      const toolCall = msg.toolCall as
        | {
            functionCalls?: Array<{
              id?: string;
              name?: string;
              args?: Record<string, unknown>;
            }>;
          }
        | undefined;

      if (toolCall?.functionCalls?.length) {
        const responses = toolCall.functionCalls.map((call) => {
          const result = call.name ? parseToolPayload(call.name, call.args, callbacks) : undefined;
          return {
            id: call.id,
            name: call.name,
            response: result ?? { ok: true },
          };
        });
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(
            JSON.stringify({
              toolResponse: {
                functionResponses: responses,
              },
            }),
          );
        }
      }

      const serverContent = msg.serverContent as
        | {
            interrupted?: boolean;
            turnComplete?: boolean;
            inputTranscription?: { text?: string };
            outputTranscription?: { text?: string };
            modelTurn?: {
              parts?: Array<{
                inlineData?: { mimeType?: string; data?: string };
              }>;
            };
          }
        | undefined;

      if (serverContent?.interrupted) {
        stopPlayback();
      }

      if (serverContent?.inputTranscription?.text) {
        callbacks.onCaption({
          role: "user",
          text: serverContent.inputTranscription.text,
          isDelta: !newUserTurn,
        });
        newUserTurn = false;
      }

      if (serverContent?.outputTranscription?.text) {
        callbacks.onCaption({
          role: "assistant",
          text: serverContent.outputTranscription.text,
          isDelta: !newAssistantTurn,
        });
        newAssistantTurn = false;
      }

      if (serverContent?.modelTurn?.parts) {
        for (const part of serverContent.modelTurn.parts) {
          if (
            part.inlineData?.data &&
            part.inlineData.mimeType?.startsWith("audio/pcm")
          ) {
            schedulePlaybackChunk(part.inlineData.data);
          }
        }
      }

      if (serverContent?.turnComplete) {
        newAssistantTurn = true;
        newUserTurn = true;
        callbacks.onTurnComplete?.();
        if (activeSources.size === 0 && !isHolding) {
          callbacks.onAudioLevel(0);
          callbacks.onStateChange("ready");
        }
      }
    };

    socket.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(connectTimeout);
        cleanup();
        reject(new Error("WebSocket Gemini Live gagal terhubung."));
      } else if (!closed) {
        callbacks.onError("Koneksi Gemini Live terputus.");
        callbacks.onStateChange("error");
      }
    };

    socket.onclose = (event) => {
      if (!settled) {
        settled = true;
        clearTimeout(connectTimeout);
        cleanup();
        reject(
          new Error(
            event.reason || `Gemini Live menutup koneksi (kode ${event.code}).`,
          ),
        );
      } else if (!closed) {
        const abnormal = event.code !== 1000 && event.code !== 1005;
        cleanup();
        if (abnormal) {
          callbacks.onError(
            event.reason
              ? `Sesi Gemini Live terputus (${event.code}): ${event.reason}`
              : `Sesi Gemini Live terputus (kode ${event.code}). Klik akhiri lalu mulai ulang.`,
          );
          callbacks.onStateChange("error");
        } else {
          callbacks.onStateChange("idle");
        }
      }
    };
  });

  return {
    provider: "gemini",
    startTalking: () => {
      if (closed || !ws || ws.readyState !== WebSocket.OPEN) return;
      if (captureCtx.state === "suspended") void captureCtx.resume();
      if (playbackCtx.state === "suspended") void playbackCtx.resume();
      stopPlayback();
      isHolding = true;
      newUserTurn = true;
      newAssistantTurn = true;
      callbacks.onStateChange("listening");
      ws.send(JSON.stringify({ realtimeInput: { activityStart: {} } }));
    },
    stopTalking: () => {
      if (closed || !isHolding || !ws || ws.readyState !== WebSocket.OPEN) return;
      isHolding = false;
      callbacks.onAudioLevel(0);
      callbacks.onStateChange("thinking");
      ws.send(JSON.stringify({ realtimeInput: { activityEnd: {} } }));
    },
    sendText: (text: string, options) => {
      const clean = text.trim();
      if (closed || !clean || !ws || ws.readyState !== WebSocket.OPEN) return;
      if (playbackCtx.state === "suspended") void playbackCtx.resume();
      stopPlayback();
      newAssistantTurn = true;
      if (!options?.silent) callbacks.onCaption({ role: "user", text: clean, isDelta: false });
      callbacks.onStateChange("thinking");
      ws.send(
        JSON.stringify({
          clientContent: {
            turns: [{ role: "user", parts: [{ text: clean }] }],
            turnComplete: true,
          },
        }),
      );
    },
    setMuted: (muted: boolean) => {
      playbackGain.gain.value = muted ? 0 : 1;
    },
    disconnect: cleanup,
  };
}

export async function connectOpenAiRealtimeSession(
  config: OpenAiTokenPayload,
  callbacks: LiveSessionCallbacks,
  signal?: AbortSignal,
): Promise<RealtimeVoiceController> {
  signal?.throwIfAborted();
  callbacks.onStateChange("connecting");

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  if (signal?.aborted) { stream.getTracks().forEach(t => t.stop()); signal.throwIfAborted(); }
  const micTrack = stream.getAudioTracks()[0];
  if (micTrack) {
    // Muted until user holds the Speak orb (Push-to-Talk)
    micTrack.enabled = false;
  }

  const pc = new RTCPeerConnection();
  const audioEl = document.createElement("audio");
  audioEl.autoplay = true;

  let closed = false;
  let isHolding = false;
  let isAssistantSpeaking = false;
  let meterRaf: number | null = null;
  let meterCtx: AudioContext | null = null;

  const stopMeter = () => {
    if (meterRaf !== null) {
      cancelAnimationFrame(meterRaf);
      meterRaf = null;
    }
    if (meterCtx) {
      void meterCtx.close().catch(() => {});
      meterCtx = null;
    }
  };

  pc.ontrack = (event) => {
    const remoteStream = event.streams[0];
    if (!remoteStream) return;
    audioEl.srcObject = remoteStream;

    try {
      meterCtx = new AudioContext();
      const source = meterCtx.createMediaStreamSource(remoteStream);
      const analyser = meterCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Float32Array(analyser.fftSize);

      let smoothedOai = 0;
      let lastOaiEmit = 0;
      const sampleMeter = (nowMs: number) => {
        if (closed) return;
        analyser.getFloatTimeDomainData(data);
        const rms = computeRms(data);
        const coeff = rms > smoothedOai ? 0.36 : 0.16;
        smoothedOai += (rms - smoothedOai) * coeff;
        if (isAssistantSpeaking && nowMs - lastOaiEmit >= 32) {
          lastOaiEmit = nowMs;
          callbacks.onAudioLevel(smoothedOai);
        }
        meterRaf = requestAnimationFrame(sampleMeter);
      };
      meterRaf = requestAnimationFrame(sampleMeter);
    } catch {
      // Audio playback still works even if level analyser fails
    }
  };

  stream.getTracks().forEach((track) => pc.addTrack(track, stream));

  const dc = pc.createDataChannel("oai-events");

  const cleanup = () => {
    if (closed) return;
    closed = true;
    signal?.removeEventListener("abort", cleanup);
    isHolding = false;
    isAssistantSpeaking = false;
    stopMeter();

    try {
      audioEl.pause();
      audioEl.srcObject = null;
    } catch {
      // Ignore audio cleanup errors
    }

    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore stop errors
      }
    });

    try {
      dc.close();
      pc.close();
    } catch {
      // Ignore peer cleanup errors
    }
  };

  const sendEvent = (payload: Record<string, unknown>) => {
    if (closed || dc.readyState !== "open") return;
    dc.send(JSON.stringify(payload));
  };

  signal?.addEventListener("abort", cleanup, { once: true });
  if (signal?.aborted) { cleanup(); signal.throwIfAborted(); }
  try {
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  const sdpResponse = await fetch(config.callsUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/sdp",
    },
    body: offer.sdp,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
  });

  if (!sdpResponse.ok) {
    cleanup();
    throw new Error(
      `OpenAI Realtime WebRTC gagal (HTTP ${sdpResponse.status}).`,
    );
  }

  const answerSdp = await sdpResponse.text();
  await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
  } catch (error) { cleanup(); throw error; }

  await new Promise<void>((resolve, reject) => {
    let connected = false;
    const onAbort = () => { clearTimeout(timeout); reject(signal?.reason ?? new DOMException("Cancelled", "AbortError")); };
    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      cleanup();
      reject(new Error("DataChannel OpenAI Realtime kehabisan waktu."));
    }, 15_000);

    signal?.addEventListener("abort", onAbort, { once: true });
    if (signal?.aborted) { onAbort(); return; }
    dc.onopen = () => {
      connected = true;
      signal?.removeEventListener("abort", onAbort);
      clearTimeout(timeout);
      // Configure manual Push-to-Talk (turn_detection: null) + tools + transcription
      sendEvent({
        type: "session.update",
        session: {
          type: "realtime",
          instructions: config.instructions,
          audio: {
            input: {
              turn_detection: null,
              transcription: { model: "gpt-4o-mini-transcribe" },
            },
            output: {
              voice: config.voice,
            },
          },
          tools: [
            { type: "function", ...LIVE_TOOL_SCHEMAS.set_expression },
            { type: "function", ...LIVE_TOOL_SCHEMAS.check_guess },
            {
              type: "function",
              ...LIVE_TOOL_SCHEMAS.show_phrase_card,
            },
            {
              type: "function",
              ...LIVE_TOOL_SCHEMAS.update_hint,
            },
          ],
          tool_choice: "auto",
        },
      });

      callbacks.onStateChange("thinking");
      sendEvent({
        type: "response.create",
        response: {
          instructions:
            "Start our live voice chat naturally right now in a lively 50:50 Mandarin and Indonesian mix (in your bright youthful voice)! Follow your SESSION OPENER instructions: greet briefly in Mandarin + Indonesian and ask the learner how to say this session's opening phrase in Mandarin. DO NOT reveal the Mandarin answer or call show_phrase_card yet — wait for them to try or say they don't know.",
        },
      });
      resolve();
    };

    dc.onclose = () => {
      if (closed) return;
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
      cleanup();
      if (!connected) reject(new Error("Koneksi suara terputus sebelum siap."));
      else { callbacks.onError("Panggilan terputus. Akhiri lalu mulai lagi, ya."); callbacks.onStateChange("error"); }
    };
    dc.onerror = () => {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", onAbort);
      if (!connected) { cleanup(); reject(new Error("Koneksi data OpenAI Realtime gagal.")); return; }
      if (!closed) {
        callbacks.onError("Koneksi data OpenAI Realtime bermasalah.");
        callbacks.onStateChange("error");
        cleanup();
      }
    };

    dc.onmessage = (event) => {
      if (closed || typeof event.data !== "string") return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(event.data) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type ?? "");

      if (
        type === "output_audio_buffer.started" ||
        type === "response.output_audio.delta" ||
        type === "response.audio.delta"
      ) {
        isAssistantSpeaking = true;
        callbacks.onStateChange("speaking");
      } else if (
        type === "output_audio_buffer.stopped" ||
        type === "output_audio_buffer.cleared"
      ) {
        isAssistantSpeaking = false;
        callbacks.onAudioLevel(0);
        if (!isHolding) callbacks.onStateChange("ready");
      } else if (
        type === "response.output_audio_transcript.delta" ||
        type === "response.audio_transcript.delta"
      ) {
        const delta = typeof msg.delta === "string" ? msg.delta : "";
        if (delta) {
          callbacks.onCaption({ role: "assistant", text: delta, isDelta: true });
        }
      } else if (type === "conversation.item.input_audio_transcription.completed") {
        const transcript =
          typeof msg.transcript === "string" ? msg.transcript.trim() : "";
        if (transcript) {
          callbacks.onCaption({ role: "user", text: transcript, isDelta: false });
        }
      } else if (type === "response.done") {
        const responseObj = msg.response as
          | {
              output?: Array<{
                type?: string;
                call_id?: string;
                name?: string;
                arguments?: string;
              }>;
            }
          | undefined;

        const fnCalls = (responseObj?.output ?? []).filter(
          (item) => item.type === "function_call" && item.call_id && item.name,
        );

        if (fnCalls.length > 0) {
          for (const call of fnCalls) {
            let parsedArgs: Record<string, unknown> = {};
            try {
              parsedArgs = call.arguments
                ? (JSON.parse(call.arguments) as Record<string, unknown>)
                : {};
            } catch {
              parsedArgs = {};
            }
            const result = parseToolPayload(call.name!, parsedArgs, callbacks);
            sendEvent({
              type: "conversation.item.create",
              item: {
                type: "function_call_output",
                call_id: call.call_id,
                output: JSON.stringify(result ?? { ok: true }),
              },
            });
          }
          sendEvent({ type: "response.create" });
        } else {
          callbacks.onTurnComplete?.();
          if (!isAssistantSpeaking && !isHolding) {
            callbacks.onStateChange("ready");
          }
        }
      } else if (type === "error") {
        const errObj = msg.error as { message?: string } | undefined;
        callbacks.onError(errObj?.message || "Terjadi gangguan pada OpenAI Realtime.");
      }
    };
  });

  return {
    provider: "openai",
    startTalking: () => {
      if (closed) return;
      if (isAssistantSpeaking) {
        sendEvent({ type: "response.cancel" });
        sendEvent({ type: "output_audio_buffer.clear" });
        isAssistantSpeaking = false;
      }
      sendEvent({ type: "input_audio_buffer.clear" });
      if (micTrack) micTrack.enabled = true;
      isHolding = true;
      callbacks.onStateChange("listening");
    },
    stopTalking: () => {
      if (closed || !isHolding) return;
      isHolding = false;
      callbacks.onStateChange("thinking");
      setTimeout(() => {
        if (closed || isHolding) return;
        if (micTrack) micTrack.enabled = false;
        sendEvent({ type: "input_audio_buffer.commit" });
        sendEvent({ type: "response.create" });
      }, 140);
    },
    sendText: (text: string, options) => {
      const clean = text.trim();
      if (closed || !clean) return;
      if (isAssistantSpeaking) {
        sendEvent({ type: "response.cancel" });
        sendEvent({ type: "output_audio_buffer.clear" });
        isAssistantSpeaking = false;
      }
      if (!options?.silent) callbacks.onCaption({ role: "user", text: clean, isDelta: false });
      callbacks.onStateChange("thinking");
      sendEvent({
        type: "conversation.item.create",
        item: {
          type: "message",
          role: "user",
          content: [{ type: "input_text", text: clean }],
        },
      });
      sendEvent({ type: "response.create" });
    },
    setMuted: (muted: boolean) => {
      audioEl.muted = muted;
    },
    disconnect: cleanup,
  };
}

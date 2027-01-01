"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { localized, type Language } from "@/lib/locales";
import { contactCopy } from "./copy";
import s from "./contact.module.css";
import { ArrowRight, ArrowUpRight, Check, Loader2, Mail, Mic, MicOff, Phone, PhoneOff } from "lucide-react";

type CallState =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking";

interface DynamicField {
  key: string;
  label: string;
  placeholder: string;
  type: "text" | "email" | "textarea";
  required?: boolean;
}

interface HandoffPromptState {
  title: string;
  fields: DynamicField[];
  values: Record<string, string>;
}

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

const USER_GOODBYE_RE =
  /^(?:\s*(?:ok|okay|alright|thank\s+you|thanks)\s*[,!.]?\s*)?(?:bye(?:\s*bye)?|goodbye|see\s+(?:you|ya)|take\s+care|have\s+a\s+(?:good|great|nice)\s+(?:day|one|night)|that'?s\s+all(?:\s+for\s+today)?|end\s+(?:the\s+)?call|hang\s+up|مع\s+السلامة|إلى\s+اللقاء|شكرا\s*انتهيت|انتهيت|باي(?:\s*باي)?)\s*[.!؟?]*$/i;

const AGENT_FAREWELL_RE =
  /(?:\b(?:goodbye|bye\s+for\s+now|take\s+care|have\s+a\s+(?:great|wonderful|good)\s+day|speak\s+soon|end(?:ing)?\s+(?:this|the)\s+call)\b|مع\s+السلامة|إلى\s+اللقاء)/i;

const ADVISOR_PROMPT = `You are a calm, executive Palama Solutions Advisor & Customer Guide speaking with visitors on the Palama website.
Speak concisely and naturally in a conversational tone: keep answers focused (2 to 4 crisp sentences), never output markdown or bullet formatting.

Accurate facts about Palama:
- Palama Co-Worker (/download) is our native Windows desktop workstation via the Microsoft Store (with a macOS version in development). It operates across browser, terminal, files, and local apps with explicit permission gates and a compact command bar.
- Palama Browser (/browser) is our Chromium-based Windows browser with an embedded AI assistant side drawer, comparison tables, inline Co-Worker connectors, unified quota, and remote Telegram control configured in Settings under Phone channels.
- Account, verification, and onboarding issues: users can verify their email via the confirmation link or /auth/verify, complete setup on /onboarding, and check approval status on /dashboard.
- Security: sandboxed execution boundaries, user-controlled permissions, and explicit approval gates on sensitive actions.
- Creator Program (/creators): open to tech, productivity, and UGC creators showcasing real workflows.

Important Escalation Rule:
- Whenever you do NOT know the answer with certainty (such as custom enterprise pricing, contracts, SLAs, unreleased features, security audits, or account-specific technical bugs) OR whenever the visitor asks to meet or speak with a human staff member:
  1. Politely tell them you can connect them with the Palama team and ask for their full name and email address (plus any needed context).
  2. Immediately invoke the request_team_followup tool with a short title, a clear summary of what they need, any name or email already shared, and the fields you asked them to fill in.
  3. Once the form fields appear below on their screen, let them know cleanly that they can fill in or review the fields right there and submit.

Call Ending Rule:
- Whenever the visitor says goodbye (such as "bye", "goodbye", "see you", "that's all", or "thank you, bye") OR asks to hang up OR once the conversation has naturally concluded after wrapping up:
  1. Call end_voice_call and deliver one brief, warm closing sentence.`;

function downsampleFloatToInt16(
  input: Float32Array,
  sourceRate: number,
  targetRate: number
): ArrayBuffer {
  if (sourceRate === targetRate) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i += 1) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out.buffer;
  }

  const ratio = sourceRate / targetRate;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const out = new Int16Array(newLength);
  for (let i = 0; i < newLength; i += 1) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const nextIdx = Math.min(input.length - 1, idx + 1);
    const frac = pos - idx;
    const sample = input[idx] * (1 - frac) + input[nextIdx] * frac;
    const clamped = Math.max(-1, Math.min(1, sample));
    out[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  return out.buffer;
}

function humanizeFieldKey(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildDynamicHandoffState(
  rawArgs: Record<string, unknown>,
  prev: HandoffPromptState | null
): HandoffPromptState {
  const title =
    typeof rawArgs.title === "string" && rawArgs.title.trim()
      ? rawArgs.title.trim().slice(0, 80)
      : prev?.title || "Connect with our team";

  const summaryVal =
    typeof rawArgs.summary === "string" ? rawArgs.summary.trim().slice(0, 1000) : "";
  const nameVal =
    typeof rawArgs.name === "string" ? rawArgs.name.trim().slice(0, 100) : "";
  const emailVal =
    typeof rawArgs.email === "string" ? rawArgs.email.trim().slice(0, 160) : "";

  const fields: DynamicField[] = [];
  const values: Record<string, string> = { ...(prev?.values || {}) };
  const seenKeys = new Set<string>();

  const pushField = (field: DynamicField, initialValue?: string) => {
    const normKey = field.key.toLowerCase().trim();
    if (!normKey || seenKeys.has(normKey)) return;
    seenKeys.add(normKey);
    fields.push({ ...field, key: normKey });
    if (initialValue && !values[normKey]) {
      values[normKey] = initialValue;
    } else if (values[normKey] === undefined) {
      values[normKey] = "";
    }
  };

  pushField(
    {
      key: "name",
      label: "Full name",
      placeholder: "Your name",
      type: "text",
      required: true,
    },
    nameVal
  );
  pushField(
    {
      key: "email",
      label: "Email address",
      placeholder: "you@company.com",
      type: "email",
      required: true,
    },
    emailVal
  );

  const requested = Array.isArray(rawArgs.requested_fields)
    ? rawArgs.requested_fields
    : [];

  for (const item of requested) {
    if (typeof item === "string") {
      const k = item.toLowerCase().trim().replace(/\s+/g, "_");
      if (!k || k === "name" || k === "email" || k === "summary" || k === "details") continue;
      pushField({
        key: k,
        label: humanizeFieldKey(k),
        placeholder: `Enter ${humanizeFieldKey(k).toLowerCase()}`,
        type: k.includes("note") || k.includes("message") ? "textarea" : "text",
      });
    } else if (item && typeof item === "object") {
      const obj = item as Record<string, unknown>;
      const rawKey = typeof obj.key === "string" ? obj.key : typeof obj.label === "string" ? obj.label : "";
      const k = rawKey.toLowerCase().trim().replace(/[^a-z0-9_]+/g, "_");
      if (!k) continue;
      if (k === "name") {
        if (typeof obj.value === "string" && obj.value.trim() && !values.name) {
          values.name = obj.value.trim().slice(0, 100);
        }
        continue;
      }
      if (k === "email") {
        if (typeof obj.value === "string" && obj.value.trim() && !values.email) {
          values.email = obj.value.trim().slice(0, 160);
        }
        continue;
      }
      if (k === "summary" || k === "details") {
        if (typeof obj.value === "string" && obj.value.trim() && !values.summary) {
          values.summary = obj.value.trim().slice(0, 1000);
        }
        continue;
      }
      const fieldType =
        obj.type === "email" || obj.type === "textarea" ? obj.type : "text";
      pushField(
        {
          key: k,
          label:
            typeof obj.label === "string" && obj.label.trim()
              ? obj.label.trim().slice(0, 60)
              : humanizeFieldKey(k),
          placeholder:
            typeof obj.placeholder === "string" && obj.placeholder.trim()
              ? obj.placeholder.trim().slice(0, 80)
              : `Enter ${humanizeFieldKey(k).toLowerCase()}`,
          type: fieldType,
        },
        typeof obj.value === "string" ? obj.value.trim().slice(0, 240) : ""
      );
    }
  }

  pushField(
    {
      key: "summary",
      label: "What you need help with",
      placeholder: "Topic, question, or preferred meeting context",
      type: "textarea",
    },
    summaryVal
  );

  return { title, fields, values };
}

export default function VoiceAdvisorClient({
  variant = "contact", lang = "en", voiceAvailable,
}: {
  voiceAvailable: boolean;
  variant?: "contact" | "sales";
  lang?: Language;
}) {
  const copy = contactCopy[lang];
  const sales = variant === "sales";
  const [callState, setCallState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [handoff, setHandoff] = useState(() => buildDynamicHandoffState({}, null));
  const [fromAdvisor, setFromAdvisor] = useState(false);
  const [submittingHandoff, setSubmittingHandoff] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const [handoffDone, setHandoffDone] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const callStateRef = useRef<CallState>("idle");
  const mutedRef = useRef(false);

  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const silentGainRef = useRef<GainNode | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const ttsAnalyserRef = useRef<AnalyserNode | null>(null);

  const settingsReadyRef = useRef(false);
  const keepAliveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextPlayTimeRef = useRef(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const oddByteRef = useRef<number | null>(null);
  const manualHangupRef = useRef(false);
  const pendingAutoEndRef = useRef(false);
  const explicitAutoEndRef = useRef(false);
  const farewellAudioDoneRef = useRef(false);
  const autoEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoEndFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopScheduledAudio = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    });
    activeSourcesRef.current.clear();
    nextPlayTimeRef.current = 0;
    oddByteRef.current = null;
  }, []);

  const cleanupCall = useCallback(() => {
    settingsReadyRef.current = false;
    pendingAutoEndRef.current = false;
    explicitAutoEndRef.current = false;
    farewellAudioDoneRef.current = false;
    if (autoEndTimerRef.current) {
      clearTimeout(autoEndTimerRef.current);
      autoEndTimerRef.current = null;
    }
    if (autoEndFallbackRef.current) {
      clearTimeout(autoEndFallbackRef.current);
      autoEndFallbackRef.current = null;
    }
    if (keepAliveTimerRef.current) {
      clearInterval(keepAliveTimerRef.current);
      keepAliveTimerRef.current = null;
    }
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {}
      processorRef.current = null;
    }
    if (silentGainRef.current) {
      try {
        silentGainRef.current.disconnect();
      } catch {}
      silentGainRef.current = null;
    }
    micAnalyserRef.current = null;
    ttsAnalyserRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    stopScheduledAudio();
    if (wsRef.current) {
      const sock = wsRef.current;
      wsRef.current = null;
      sock.onopen = null;
      sock.onmessage = null;
      sock.onerror = null;
      sock.onclose = null;
      if (sock.readyState === WebSocket.OPEN || sock.readyState === WebSocket.CONNECTING) {
        try {
          sock.close(1000);
        } catch {}
      }
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      ctx.close().catch(() => {});
    }
    setMuted(false);
    setCallState("idle");
  }, [stopScheduledAudio]);

  useEffect(() => {
    return () => {
      manualHangupRef.current = true;
      cleanupCall();
    };
  }, [cleanupCall]);

  // Redraw the voice rings only while a call is active.
  useEffect(() => {
    let rafId = 0;
    const animate = callState !== "idle" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let phase = 0;
    let smoothLevel = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const size = 280;
        if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
          canvas.width = size * dpr;
          canvas.height = size * dpr;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, size, size);

          const cx = size / 2;
          const cy = size / 2;
          const state = callStateRef.current;

          let rawLevel = 0;
          let bins: Uint8Array | null = null;
          const analyser =
            state === "listening" && !mutedRef.current
              ? micAnalyserRef.current
              : state === "speaking"
                ? ttsAnalyserRef.current
                : null;

          if (analyser) {
            const arr = new Uint8Array(analyser.frequencyBinCount);
            analyser.getByteFrequencyData(arr);
            bins = arr;
            let sum = 0;
            const n = Math.min(44, arr.length);
            for (let i = 0; i < n; i += 1) sum += arr[i];
            rawLevel = Math.min(1, sum / Math.max(1, n * 130));
          } else if (state === "connecting" || state === "thinking") {
            rawLevel = 0.14 + Math.sin(phase * 2.2) * 0.05;
          } else if (state === "speaking") {
            rawLevel = 0.25 + Math.abs(Math.sin(phase * 3.1)) * 0.16;
          }

          smoothLevel += (rawLevel - smoothLevel) * 0.15;
          phase += state === "idle" ? 0.012 : 0.03 + smoothLevel * 0.025;

          for (let ring = 0; ring < 3; ring += 1) {
            const baseR = 70 + ring * 17;
            ctx.beginPath();
            const points = 96;
            for (let p = 0; p <= points; p += 1) {
              const theta = (p / points) * Math.PI * 2;
              let disp = 0;
              if (bins && bins.length > 0) {
                const bIdx = Math.floor(((p % (points / 2)) / (points / 2)) * Math.min(32, bins.length - 1));
                disp = (bins[bIdx] / 255) * (9 - ring * 2.2);
              } else {
                const waveScale = state === "idle" ? 1.3 : 3.8 + smoothLevel * 11;
                disp =
                  Math.sin(theta * (3 + ring) + phase * (1.2 + ring * 0.35)) *
                  (waveScale * (1 - ring * 0.22));
              }
              const r = baseR + disp;
              const x = cx + Math.cos(theta) * r;
              const y = cy + Math.sin(theta) * r;
              if (p === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.strokeStyle = ["#4c63f5", "#518aff", "#16856b"][ring];
            ctx.globalAlpha = 0.64 - ring * 0.18 + smoothLevel * 0.28;
            ctx.lineWidth = 4;
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      if (animate) rafId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(rafId);
  }, [callState]);

  const schedulePcmAudio = useCallback((rawBuffer: ArrayBuffer) => {
    const ctx = audioCtxRef.current;
    const analyser = ttsAnalyserRef.current;
    if (!ctx || !analyser) return;

    let bytes = new Uint8Array(rawBuffer);
    if (oddByteRef.current !== null) {
      const merged = new Uint8Array(bytes.length + 1);
      merged[0] = oddByteRef.current;
      merged.set(bytes, 1);
      bytes = merged;
      oddByteRef.current = null;
    }
    if (bytes.length % 2 === 1) {
      oddByteRef.current = bytes[bytes.length - 1];
      bytes = bytes.slice(0, bytes.length - 1);
    }
    if (bytes.length < 2) return;

    const sampleCount = bytes.length / 2;
    const float32 = new Float32Array(sampleCount);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let i = 0; i < sampleCount; i += 1) {
      float32[i] = view.getInt16(i * 2, true) / 32768;
    }

    const audioBuffer = ctx.createBuffer(1, sampleCount, OUTPUT_SAMPLE_RATE);
    audioBuffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(analyser);

    const startTime = Math.max(ctx.currentTime + 0.015, nextPlayTimeRef.current);
    nextPlayTimeRef.current = startTime + audioBuffer.duration;
    activeSourcesRef.current.add(source);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        if (pendingAutoEndRef.current && farewellAudioDoneRef.current) {
          if (autoEndTimerRef.current) clearTimeout(autoEndTimerRef.current);
          autoEndTimerRef.current = setTimeout(() => {
            manualHangupRef.current = true;
            cleanupCall();
          }, 280);
          return;
        }
        if (callStateRef.current === "speaking") {
          setCallState("listening");
        }
      }
    };
    source.start(startTime);
  }, [cleanupCall]);

  const handleClientFunctionCall = useCallback(
    (ws: WebSocket, fn: { id?: string; name?: string; arguments?: unknown; client_side?: boolean }) => {
      if (!fn || fn.client_side === false) return;
      const callId = typeof fn.id === "string" ? fn.id : "";
      const fnName = typeof fn.name === "string" ? fn.name : "";

      let parsedArgs: Record<string, unknown> = {};
      if (typeof fn.arguments === "string") {
        try {
          parsedArgs = JSON.parse(fn.arguments) as Record<string, unknown>;
        } catch {}
      } else if (fn.arguments && typeof fn.arguments === "object") {
        parsedArgs = fn.arguments as Record<string, unknown>;
      }

      if (fnName === "request_team_followup") {
        setFromAdvisor(true);
        setHandoffDone(false);
        setHandoffError(null);
        setHandoff((prev) => buildDynamicHandoffState(parsedArgs, prev));

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "FunctionCallResponse",
              id: callId,
              name: fnName,
              content: JSON.stringify({
                fields_displayed: true,
                status: "shown_to_visitor",
              }),
            })
          );
        }
        return;
      }

      if (fnName === "end_voice_call") {
        pendingAutoEndRef.current = true;
        explicitAutoEndRef.current = true;
        farewellAudioDoneRef.current = false;
        if (autoEndFallbackRef.current) clearTimeout(autoEndFallbackRef.current);
        autoEndFallbackRef.current = setTimeout(() => {
          manualHangupRef.current = true;
          cleanupCall();
        }, 7000);

        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: "FunctionCallResponse",
              id: callId,
              name: fnName,
              content: JSON.stringify({
                ending: true,
                instruction: "Deliver one brief polite goodbye sentence and conclude.",
              }),
            })
          );
        }
        return;
      }

      if (ws.readyState === WebSocket.OPEN && callId && fnName) {
        ws.send(
          JSON.stringify({
            type: "FunctionCallResponse",
            id: callId,
            name: fnName,
            content: JSON.stringify({ error: "Unsupported function" }),
          })
        );
      }
    },
    [cleanupCall]
  );

  const openVoiceAgentSocket = useCallback(
    function connect(token: string, protocol: "bearer" | "token", allowRetry: boolean) {
      const ws = new WebSocket("wss://agent.deepgram.com/v1/agent/converse", [
        protocol,
        token,
      ]);
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;
      let opened = false;

      ws.onopen = () => {
        opened = true;
        const settingsPayload = {
          type: "Settings",
          audio: {
            input: {
              encoding: "linear16",
              sample_rate: INPUT_SAMPLE_RATE,
            },
            output: {
              encoding: "linear16",
              sample_rate: OUTPUT_SAMPLE_RATE,
              container: "none",
            },
          },
          agent: {
            language: "en",
            listen: {
              provider: {
                type: "deepgram",
                model: "nova-3",
                version: "v1",
              },
            },
            think: {
              provider: {
                type: "open_ai",
                model: "gpt-4o-mini",
                temperature: 0.5,
              },
              prompt: ADVISOR_PROMPT,
              functions: [
                {
                  name: "request_team_followup",
                  description:
                    "Display follow-up contact fields on the visitor screen whenever you do not know an answer or when the visitor asks to meet or speak with a staff member. Ask for their name and email, and pass the requested fields and any values they already mentioned.",
                  parameters: {
                    type: "object",
                    properties: {
                      title: {
                        type: "string",
                        description: "Short heading for the form card (e.g. 'Meet with Palama team' or 'Team follow-up')",
                      },
                      summary: {
                        type: "string",
                        description: "Concise summary of the visitor's unanswered question, issue, or meeting request",
                      },
                      name: {
                        type: "string",
                        description: "Visitor name if already spoken aloud",
                      },
                      email: {
                        type: "string",
                        description: "Visitor email if already spoken aloud",
                      },
                      requested_fields: {
                        type: "array",
                        description: "Additional fields requested by the advisor (such as company, team_size, or preferred_time)",
                        items: {
                          type: "object",
                          properties: {
                            key: { type: "string" },
                            label: { type: "string" },
                            placeholder: { type: "string" },
                            type: { type: "string" },
                            value: { type: "string" },
                          },
                          required: ["key", "label"],
                        },
                      },
                    },
                    required: ["title", "summary"],
                  },
                },
                {
                  name: "end_voice_call",
                  description:
                    "End and disconnect the call cleanly after saying goodbye when the visitor says bye, wants to hang up, or finishes the conversation.",
                  parameters: {
                    type: "object",
                    properties: {
                      reason: {
                        type: "string",
                        description: "Why the call is ending",
                      },
                    },
                  },
                },
              ],
            },
            speak: {
              provider: {
                type: "deepgram",
                version: "v1",
                model: "aura-2-thalia-en",
              },
            },
            greeting:
              "Hello, welcome to Palama. What are you looking to build or get help with today?",
          },
        };
        ws.send(JSON.stringify(settingsPayload));

        if (keepAliveTimerRef.current) clearInterval(keepAliveTimerRef.current);
        keepAliveTimerRef.current = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: "KeepAlive" }));
          }
        }, 8000);
      };

      ws.onmessage = async (event) => {
        if (typeof event.data === "string") {
          try {
            const msg = JSON.parse(event.data);
            switch (msg.type) {
              case "SettingsApplied":
                settingsReadyRef.current = true;
                setCallState("listening");
                break;
              case "UserStartedSpeaking":
                stopScheduledAudio();
                if (pendingAutoEndRef.current && !explicitAutoEndRef.current) {
                  pendingAutoEndRef.current = false;
                  farewellAudioDoneRef.current = false;
                  if (autoEndFallbackRef.current) {
                    clearTimeout(autoEndFallbackRef.current);
                    autoEndFallbackRef.current = null;
                  }
                }
                setCallState("listening");
                break;
              case "AgentThinking":
                setCallState("thinking");
                break;
              case "AgentStartedSpeaking":
                farewellAudioDoneRef.current = false;
                setCallState("speaking");
                break;
              case "AgentAudioDone":
                farewellAudioDoneRef.current = true;
                if (pendingAutoEndRef.current && activeSourcesRef.current.size === 0) {
                  if (autoEndTimerRef.current) clearTimeout(autoEndTimerRef.current);
                  autoEndTimerRef.current = setTimeout(() => {
                    manualHangupRef.current = true;
                    cleanupCall();
                  }, 280);
                } else if (activeSourcesRef.current.size === 0) {
                  setCallState("listening");
                }
                break;
              case "ConversationText": {
                const textContent = typeof msg.content === "string" ? msg.content.trim() : "";
                if (!textContent) break;
                if (msg.role === "user" && USER_GOODBYE_RE.test(textContent)) {
                  pendingAutoEndRef.current = true;
                  explicitAutoEndRef.current = true;
                  if (autoEndFallbackRef.current) clearTimeout(autoEndFallbackRef.current);
                  autoEndFallbackRef.current = setTimeout(() => {
                    manualHangupRef.current = true;
                    cleanupCall();
                  }, 7000);
                } else if (msg.role === "assistant" && AGENT_FAREWELL_RE.test(textContent)) {
                  pendingAutoEndRef.current = true;
                  if (farewellAudioDoneRef.current && activeSourcesRef.current.size === 0) {
                    if (autoEndTimerRef.current) clearTimeout(autoEndTimerRef.current);
                    autoEndTimerRef.current = setTimeout(() => {
                      manualHangupRef.current = true;
                      cleanupCall();
                    }, 280);
                  } else {
                    if (autoEndFallbackRef.current) clearTimeout(autoEndFallbackRef.current);
                    autoEndFallbackRef.current = setTimeout(() => {
                      manualHangupRef.current = true;
                      cleanupCall();
                    }, 7000);
                  }
                }
                break;
              }
              case "FunctionCallRequest": {
                if (Array.isArray(msg.functions)) {
                  for (const fn of msg.functions) {
                    handleClientFunctionCall(ws, fn);
                  }
                } else if (msg.name) {
                  handleClientFunctionCall(ws, msg);
                }
                break;
              }
              case "Error":
                setNotice(copy.unavailable);
                cleanupCall();
                break;
              default:
                break;
            }
          } catch {}
          return;
        }

        const rawBuffer =
          event.data instanceof ArrayBuffer
            ? event.data
            : event.data instanceof Blob
              ? await event.data.arrayBuffer()
              : null;
        if (rawBuffer && callStateRef.current !== "idle") {
          setCallState("speaking");
          schedulePcmAudio(rawBuffer);
        }
      };

      ws.onerror = () => {
        if (!opened && allowRetry) {
          ws.onclose = null;
          try {
            ws.close();
          } catch {}
          connect(token, "token", false);
          return;
        }
        if (!manualHangupRef.current) {
          setNotice(copy.unavailable);
        }
        cleanupCall();
      };

      ws.onclose = () => {
        if (!opened && allowRetry && !manualHangupRef.current) {
          connect(token, "token", false);
          return;
        }
        if (!manualHangupRef.current && callStateRef.current !== "idle") {
          cleanupCall();
        }
      };
    },
    [cleanupCall, handleClientFunctionCall, schedulePcmAudio, stopScheduledAudio, copy.unavailable]
  );

  const startCall = useCallback(async () => {
    if (!voiceAvailable || callStateRef.current !== "idle" || audioCtxRef.current) return;
    setNotice(null);
    manualHangupRef.current = false;
    setCallState("connecting");
    let context: AudioContext | null = null;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone is unavailable in this browser.");
      }

      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new Ctor();
      context = ctx;
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume();
        if (audioCtxRef.current !== ctx) return;
      }

      const ttsAnalyser = ctx.createAnalyser();
      ttsAnalyser.fftSize = 128;
      ttsAnalyser.smoothingTimeConstant = 0.78;
      ttsAnalyser.connect(ctx.destination);
      ttsAnalyserRef.current = ttsAnalyser;

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      // A visitor can leave or hang up while the permission prompt is still open.
      if (audioCtxRef.current !== ctx) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      micStreamRef.current = stream;

      const sessionRes = await fetch("/api/contact/voice-session", { method: "POST" });
      if (audioCtxRef.current !== ctx) return;
      if (!sessionRes.ok) throw new Error("Voice unavailable");
      const sessionData = await sessionRes.json();
      if (audioCtxRef.current !== ctx) return;
      const accessToken =
        typeof sessionData?.accessToken === "string" ? sessionData.accessToken : "";
      if (!accessToken) {
        throw new Error("Voice advisory is temporarily unavailable.");
      }

      const micSource = ctx.createMediaStreamSource(stream);
      const micAnalyser = ctx.createAnalyser();
      micAnalyser.fftSize = 128;
      micAnalyser.smoothingTimeConstant = 0.72;
      micSource.connect(micAnalyser);
      micAnalyserRef.current = micAnalyser;

      const processor = ctx.createScriptProcessor(2048, 1, 1);
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      processorRef.current = processor;
      silentGainRef.current = silentGain;

      micSource.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      processor.onaudioprocess = (ev) => {
        if (
          mutedRef.current ||
          !settingsReadyRef.current ||
          !wsRef.current ||
          wsRef.current.readyState !== WebSocket.OPEN
        ) {
          return;
        }
        const floatChunk = ev.inputBuffer.getChannelData(0);
        const pcm = downsampleFloatToInt16(floatChunk, ctx.sampleRate, INPUT_SAMPLE_RATE);
        wsRef.current.send(pcm);
      };

      openVoiceAgentSocket(accessToken, "bearer", true);
    } catch (err) {
      if (audioCtxRef.current !== context || manualHangupRef.current) return;
      cleanupCall();
      const denied = err instanceof Error && ["NotAllowedError", "PermissionDeniedError"].includes(err.name);
      setNotice(denied ? copy.micError : copy.unavailable);
    }
  }, [cleanupCall, openVoiceAgentSocket, copy, voiceAvailable]);

  const handleEndCall = useCallback(() => {
    manualHangupRef.current = true;
    cleanupCall();
  }, [cleanupCall]);

  const handleHandoffFieldChange = useCallback((key: string, value: string) => {
    setHandoff((prev) =>
      prev ? { ...prev, values: { ...prev.values, [key]: value } } : prev
    );
  }, []);

  const handleHandoffSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!handoff || submittingHandoff) return;

      const name = (handoff.values.name || "").trim();
      const email = (handoff.values.email || "").trim();
      const summary = (handoff.values.summary || "").trim();

      if (name.length < 2) {
        setHandoffError(copy.invalidName);
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setHandoffError(copy.invalidEmail);
        return;
      }

      if (!fromAdvisor && !summary) {
        setHandoffError(copy.required);
        return;
      }
      const extras: Record<string, string> = {};
      for (const f of handoff.fields) {
        if (f.key !== "name" && f.key !== "email" && f.key !== "summary") {
          const val = (handoff.values[f.key] || "").trim();
          if (val) extras[f.label] = val;
        }
      }

      setSubmittingHandoff(true);
      setHandoffError(null);

      try {
        const res = await fetch("/api/contact/handoff", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name, email, summary, extras,
            source: fromAdvisor ? "voice_advisor" : sales ? "sales_form" : "contact_form",
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.ok) {
          setHandoffError(res.status === 429 ? copy.slow : copy.failed);
          return;
        }

        setHandoffDone(true);

        if (fromAdvisor && wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: "InjectUserMessage",
              content: `I just submitted the form with my name (${name}) and email (${email}).`,
            })
          );
        }
      } catch {
        setHandoffError(copy.failed);
      } finally {
        setSubmittingHandoff(false);
      }
    },
    [handoff, submittingHandoff, copy, sales, fromAdvisor]
  );

  const isActive = callState !== "idle";

  const statusText = callState === "idle" ? copy.language
    : callState === "listening" && muted ? copy.muted : copy[callState];
  const labels: Record<string, string> = { name: copy.name, email: copy.email, summary: copy.summary };

  return (
    <div id="contact" className={s.page} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <div>
        {sales ? <h1 className={s.sales}>{copy.sales}</h1> : <h1>{copy.title}<span>{copy.accent}</span></h1>}
        <p className={s.intro}>{sales ? copy.salesIntro : copy.intro}</p>
        <a className={s.address} href="mailto:office@palamalab.com">
          <Mail size={23} aria-hidden /><bdi>office@palamalab.com</bdi>
        </a>
        <section className={s.voice} aria-labelledby="voice-heading">
          <div className={s.orb} aria-hidden="true">
            <canvas ref={canvasRef} />
            <span>{callState === "connecting" ? <Loader2 className={s.spin} /> : muted ? <MicOff /> : <Mic />}</span>
          </div>
          <div>
            <h2 id="voice-heading">{copy.voice}</h2>
            <p role="status">{voiceAvailable ? statusText : copy.unavailable}</p>
            {voiceAvailable && <div className={s.controls}>
              {!isActive ? (
                <button type="button" onClick={() => void startCall()}>
                  <Phone size={17} aria-hidden />{copy.start}
                </button>
              ) : <>
                <button type="button" className={s.mute} aria-label={muted ? copy.unmute : copy.mute}
                  onClick={() => setMuted(m => !m)} disabled={callState === "connecting"}>
                  {muted ? <MicOff size={18} /> : <Mic size={18} />}
                </button>
                <button type="button" className={s.end} onClick={handleEndCall}>
                  <PhoneOff size={17} aria-hidden />{copy.end}
                </button>
              </>}
            </div>}
          </div>
        </section>
        {notice && <p role="alert" className={s.error}>{notice}</p>}
        <a className={s.other} href={localized(lang, sales ? "/contact" : "/contact/sales")}>
          {sales ? copy.back : copy.sales}<ArrowUpRight aria-hidden size={18} />
        </a>
      </div>

      <section aria-labelledby="message-heading" className={s.form}>
        {handoffDone ? (
          <div role="status" className={s.success}>
            <Check size={56} aria-hidden />
            <h2 id="message-heading">{copy.sent}</h2>
            <p>{copy.reply} <bdi>{handoff.values.email.trim()}</bdi></p>
            <button type="button" onClick={() => {
              setHandoff(buildDynamicHandoffState({}, null));
              setHandoffDone(false);
              setFromAdvisor(false);
            }}>{copy.again}</button>
          </div>
        ) : <>
          <h2 id="message-heading">{copy.form}</h2>
          {fromAdvisor && <p role="status">{copy.followUp} <bdi>{handoff.title}</bdi></p>}
          <form onSubmit={handleHandoffSubmit}>
            {handoff.fields.map(field => {
              const props = {
                id: "contact-" + field.key,
                name: field.key,
                value: handoff.values[field.key] || "",
                required: field.required || (field.key === "summary" && !fromAdvisor),
                disabled: submittingHandoff,
                dir: field.type === "email" ? "ltr" : "auto",
                maxLength: field.key === "summary" ? 1200 : field.key === "name" ? 100 : field.key === "email" ? 160 : 240,
                placeholder: field.key === "summary" ? copy.hint : labels[field.key] ? "" : field.placeholder,
              };
              return <div key={field.key}>
                <label htmlFor={props.id}>{labels[field.key] || field.label}</label>
                {field.type === "textarea" ? (
                  <textarea {...props} onChange={e => handleHandoffFieldChange(field.key, e.target.value)} />
                ) : (
                  <input {...props} type={field.type} autoComplete={field.key === "name" || field.key === "email" ? field.key : "off"}
                    onChange={e => handleHandoffFieldChange(field.key, e.target.value)} />
                )}
              </div>;
            })}
            {handoffError && <p className={s.error} role="alert">{handoffError}{" "}
              {handoffError === copy.failed && <a href={"mailto:office@palamalab.com?body=" + encodeURIComponent(handoff.values.summary)}>
                <bdi>office@palamalab.com</bdi>
              </a>}
            </p>}
            <div className={s.actions}>
              <button type="submit" disabled={submittingHandoff}>
                {submittingHandoff ? copy.sending : copy.send}<ArrowRight size={18} aria-hidden />
              </button>
              <Link href="/legal/privacy">{copy.privacy}</Link>
            </div>
          </form>
        </>}
      </section>
    </div>
  );
}

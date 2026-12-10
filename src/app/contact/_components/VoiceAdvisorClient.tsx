"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Mic, MicOff, PhoneOff, X } from "lucide-react";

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
- Palama Co-Worker (/download) is our native Windows desktop workstation via the Microsoft Store (with a macOS Apple Silicon waitlist on /download). It operates across browser, terminal, files, and local apps with explicit permission gates and a compact command bar.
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
  variant = "contact",
}: {
  variant?: "contact" | "sales";
}) {
  const [callState, setCallState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [handoff, setHandoff] = useState<HandoffPromptState | null>(null);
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

  // High-DPI minimal acoustic orb animation
  useEffect(() => {
    let rafId = 0;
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

          const auraAlpha =
            state === "idle"
              ? 0.075
              : state === "speaking" || state === "listening"
                ? 0.18 + smoothLevel * 0.18
                : 0.13;
          const aura = ctx.createRadialGradient(cx, cy, 36, cx, cy, 134);
          aura.addColorStop(0, `rgba(255, 255, 255, ${auraAlpha.toFixed(3)})`);
          aura.addColorStop(0.55, `rgba(255, 255, 255, ${(auraAlpha * 0.28).toFixed(3)})`);
          aura.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, cy, 134, 0, Math.PI * 2);
          ctx.fill();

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
            const ringAlpha =
              state === "idle"
                ? 0.16 - ring * 0.04
                : Math.min(0.75, 0.36 - ring * 0.08 + smoothLevel * 0.24);
            ctx.strokeStyle = `rgba(255, 255, 255, ${Math.max(0.04, ringAlpha).toFixed(2)})`;
            ctx.lineWidth = ring === 0 ? 1.25 : 0.9;
            ctx.stroke();
          }

          const coreR = 52 + smoothLevel * 3;
          const coreGrad = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, coreR);
          coreGrad.addColorStop(0, "rgba(44, 44, 52, 0.94)");
          coreGrad.addColorStop(1, "rgba(8, 8, 10, 0.98)");
          ctx.fillStyle = coreGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
          ctx.strokeStyle =
            state === "idle"
              ? "rgba(255, 255, 255, 0.18)"
              : state === "listening"
                ? "rgba(255, 255, 255, 0.68)"
                : "rgba(255, 255, 255, 0.42)";
          ctx.lineWidth = 1.1;
          ctx.stroke();

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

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
    (token: string, protocol: "bearer" | "token", allowRetry: boolean) => {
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
                setNotice("Unable to continue the voice session right now.");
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
          openVoiceAgentSocket(token, "token", false);
          return;
        }
        if (!manualHangupRef.current) {
          setNotice("Voice connection interrupted. Please try again.");
        }
        cleanupCall();
      };

      ws.onclose = () => {
        if (!opened && allowRetry && !manualHangupRef.current) {
          openVoiceAgentSocket(token, "token", false);
          return;
        }
        if (!manualHangupRef.current && callStateRef.current !== "idle") {
          cleanupCall();
        }
      };
    },
    [cleanupCall, handleClientFunctionCall, schedulePcmAudio, stopScheduledAudio]
  );

  const startCall = useCallback(async () => {
    if (callStateRef.current !== "idle") return;
    setNotice(null);
    manualHangupRef.current = false;
    setCallState("connecting");

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone is unavailable in this browser.");
      }

      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new Ctor();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const ttsAnalyser = ctx.createAnalyser();
      ttsAnalyser.fftSize = 128;
      ttsAnalyser.smoothingTimeConstant = 0.78;
      ttsAnalyser.connect(ctx.destination);
      ttsAnalyserRef.current = ttsAnalyser;

      const [stream, sessionRes] = await Promise.all([
        navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        }),
        fetch("/api/contact/voice-session", { method: "POST" }),
      ]);

      micStreamRef.current = stream;

      if (!sessionRes.ok) {
        const errPayload = await sessionRes.json().catch(() => null);
        throw new Error(errPayload?.error || "Voice advisory is temporarily unavailable.");
      }

      const sessionData = await sessionRes.json();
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
    } catch (err: any) {
      cleanupCall();
      const friendly =
        err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError"
          ? "Microphone permission is required for voice calls."
          : err?.message || "Voice advisory is temporarily unavailable.";
      setNotice(friendly);
    }
  }, [cleanupCall, openVoiceAgentSocket]);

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
        setHandoffError("Please enter your name.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setHandoffError("Please enter a valid email address.");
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
          body: JSON.stringify({ name, email, summary, extras }),
        });
        const data = await res.json();
        if (!res.ok) {
          setHandoffError(data?.error || "Could not submit your details.");
          return;
        }

        setHandoffDone(true);

        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: "InjectUserMessage",
              content: `I just submitted the form with my name (${name}) and email (${email}).`,
            })
          );
        }
      } catch {
        setHandoffError("Could not send your details right now.");
      } finally {
        setSubmittingHandoff(false);
      }
    },
    [handoff, submittingHandoff]
  );

  const isActive = callState !== "idle";

  const statusText =
    callState === "connecting"
      ? "Connecting..."
      : callState === "speaking"
        ? "Speaking"
        : callState === "thinking"
          ? "Thinking..."
          : callState === "listening"
            ? muted
              ? "Microphone muted"
              : "Listening"
            : "Ready when you are";

  return (
    <main className="va-root">
      <style>{`
        .va-root {
          min-height: 100vh;
          background: #000000;
          color: #ffffff;
          position: relative;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: calc(var(--nav-height) + 28px) 24px 64px;
          overflow-x: hidden;
          text-align: center;
          font-family: var(--font-geist-sans), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .va-mist {
          position: absolute;
          left: 50%;
          top: 46%;
          transform: translate(-50%, -50%);
          width: min(760px, 100vw);
          height: min(620px, 85vh);
          background: radial-gradient(circle, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.015) 45%, rgba(0,0,0,0) 72%);
          pointer-events: none;
          z-index: 0;
        }
        .va-inner {
          position: relative;
          z-index: 2;
          max-width: 520px;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
        }
        .va-kicker {
          font-size: 0.72rem;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #71717a;
          font-weight: 600;
          margin-bottom: 14px;
        }
        .va-title {
          font-size: clamp(2.15rem, 4.8vw, 3.35rem);
          font-weight: 600;
          letter-spacing: -0.045em;
          line-height: 1.05;
          color: #ffffff;
          margin: 0 0 12px;
        }
        .va-sub {
          font-size: 0.96rem;
          color: #8a8a93;
          line-height: 1.55;
          max-width: 400px;
          margin: 0 0 20px;
        }
        .va-orb-trigger {
          position: relative;
          width: 280px;
          height: 280px;
          border: none;
          background: transparent;
          padding: 0;
          margin: 0 0 16px;
          border-radius: 50%;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          outline: none;
          transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .va-orb-trigger:hover {
          transform: scale(1.02);
        }
        .va-orb-trigger:focus-visible {
          box-shadow: 0 0 0 2px rgba(255,255,255,0.45);
        }
        .va-orb-center {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          color: #ffffff;
        }
        .va-spin {
          animation: va-spin 1.1s linear infinite;
        }
        @keyframes va-spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .va-status {
          font-size: 0.84rem;
          color: #a1a1aa;
          letter-spacing: 0.01em;
          margin-bottom: 22px;
          min-height: 20px;
        }
        .va-start-btn {
          height: 48px;
          padding: 0 26px;
          border-radius: 9999px;
          border: none;
          background: #ffffff;
          color: #09090b;
          font-size: 0.92rem;
          font-weight: 600;
          font-family: inherit;
          display: inline-flex;
          align-items: center;
          gap: 9px;
          cursor: pointer;
          transition: transform 0.18s ease, opacity 0.18s ease;
        }
        .va-start-btn:hover {
          transform: translateY(-1px);
          opacity: 0.94;
        }
        .va-call-controls {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 14px;
        }
        .va-circle-btn {
          width: 48px;
          height: 48px;
          border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.16);
          background: rgba(255,255,255,0.06);
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: border-color 0.18s ease, background 0.18s ease;
        }
        .va-circle-btn:hover {
          border-color: rgba(255,255,255,0.34);
          background: rgba(255,255,255,0.12);
        }
        .va-circle-btn.muted {
          background: #ffffff;
          color: #09090b;
          border-color: #ffffff;
        }
        .va-end-pill {
          height: 48px;
          padding: 0 22px;
          border-radius: 9999px;
          border: 1px solid #ef4444;
          background: #dc2626;
          color: #ffffff;
          font-size: 0.88rem;
          font-weight: 600;
          font-family: inherit;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          transition: border-color 0.18s ease, background 0.18s ease, transform 0.16s ease;
        }
        .va-end-pill:hover {
          border-color: #f87171;
          background: #ef4444;
          transform: translateY(-1px);
        }
        .va-notice {
          margin-top: 18px;
          font-size: 0.82rem;
          color: #a1a1aa;
          max-width: 360px;
          line-height: 1.5;
        }
        .va-handoff-card {
          margin-top: 28px;
          width: 100%;
          max-width: 440px;
          padding: 22px;
          border-radius: 20px;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.12);
          box-shadow: 0 24px 60px rgba(0,0,0,0.65);
          text-align: left;
          animation: va-fade-up 0.28s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes va-fade-up {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .va-handoff-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }
        .va-handoff-title {
          font-size: 1.02rem;
          font-weight: 600;
          color: #ffffff;
          margin: 0 0 4px;
        }
        .va-handoff-desc {
          font-size: 0.82rem;
          color: #8a8a93;
          margin: 0;
          line-height: 1.45;
        }
        .va-close-btn {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: 1px solid rgba(255,255,255,0.12);
          background: transparent;
          color: #a1a1aa;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
        }
        .va-close-btn:hover {
          color: #ffffff;
          border-color: rgba(255,255,255,0.28);
        }
        .va-field-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
          margin-bottom: 12px;
        }
        .va-label {
          font-size: 0.76rem;
          font-weight: 500;
          color: #a1a1aa;
        }
        .va-input, .va-textarea {
          width: 100%;
          border-radius: 12px;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.12);
          color: #ffffff;
          font-size: 0.88rem;
          font-family: inherit;
          outline: none;
          transition: border-color 0.16s ease;
        }
        .va-input {
          height: 42px;
          padding: 0 14px;
        }
        .va-textarea {
          padding: 10px 14px;
          resize: vertical;
          min-height: 70px;
        }
        .va-input:focus, .va-textarea:focus {
          border-color: rgba(255,255,255,0.38);
        }
        .va-handoff-err {
          font-size: 0.8rem;
          color: #f87171;
          margin: 4px 0 12px;
        }
        .va-handoff-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 14px;
        }
        .va-btn-submit {
          height: 40px;
          padding: 0 20px;
          border-radius: 9999px;
          border: none;
          background: #ffffff;
          color: #09090b;
          font-size: 0.86rem;
          font-weight: 600;
          font-family: inherit;
          cursor: pointer;
        }
        .va-btn-submit:disabled {
          opacity: 0.55;
          cursor: default;
        }
        .va-handoff-done {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 6px 0 2px;
        }
        .va-done-badge {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: #ffffff;
          color: #09090b;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        @media (max-width: 560px) {
          .va-root {
            padding: calc(var(--nav-height) + 18px) 16px 48px;
          }
          .va-orb-trigger {
            width: 244px;
            height: 244px;
          }
          .va-handoff-card {
            padding: 18px;
          }
        }
      `}</style>

      <div className="va-mist" aria-hidden="true" />

      <div className="va-inner">
        <div className="va-kicker">
          {variant === "sales" ? "Palama Advisory" : "Palama Voice"}
        </div>

        <h1 className="va-title">Talk with Palama.</h1>

        <p className="va-sub">
          Speak directly with a voice advisor about architecture, Co-Worker, Browser, or team rollouts.
        </p>

        <button
          type="button"
          className="va-orb-trigger"
          onClick={() => {
            if (!isActive) {
              void startCall();
            } else {
              setMuted((m) => !m);
            }
          }}
          aria-label={
            !isActive
              ? "Start voice conversation"
              : muted
                ? "Unmute microphone"
                : "Mute microphone"
          }
        >
          <canvas
            ref={canvasRef}
            style={{ width: "100%", height: "100%", display: "block" }}
          />
          <span className="va-orb-center">
            {callState === "connecting" ? (
              <Loader2 size={24} className="va-spin" />
            ) : isActive && muted ? (
              <MicOff size={24} />
            ) : (
              <Mic size={24} />
            )}
          </span>
        </button>

        <div className="va-status" aria-live="polite">
          {statusText}
        </div>

        {!isActive ? (
          <button
            type="button"
            className="va-start-btn"
            onClick={() => void startCall()}
          >
            <Mic size={16} />
            <span>Start conversation</span>
          </button>
        ) : (
          <div className="va-call-controls">
            <button
              type="button"
              className={`va-circle-btn ${muted ? "muted" : ""}`}
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute microphone" : "Mute microphone"}
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>

            <button
              type="button"
              className="va-end-pill"
              onClick={handleEndCall}
            >
              <PhoneOff size={16} />
              <span>End</span>
            </button>
          </div>
        )}

        {notice && <p className="va-notice">{notice}</p>}

        {handoff && (
          <section className="va-handoff-card" aria-label="Team follow-up request">
            <div className="va-handoff-head">
              <div>
                <h2 className="va-handoff-title">{handoff.title}</h2>
                <p className="va-handoff-desc">
                  {handoffDone
                    ? "Your request is with the Palama team."
                    : "Review or fill in the details requested by the advisor."}
                </p>
              </div>
              <button
                type="button"
                className="va-close-btn"
                onClick={() => setHandoff(null)}
                aria-label="Close form"
              >
                <X size={14} />
              </button>
            </div>

            {handoffDone ? (
              <div className="va-handoff-done">
                <span className="va-done-badge">
                  <Check size={15} strokeWidth={2.5} />
                </span>
                <p style={{ fontSize: "0.88rem", color: "#e4e4e7", margin: 0, lineHeight: 1.5 }}>
                  Thank you, {handoff.values.name}. Someone from our team will email{" "}
                  <strong>{handoff.values.email}</strong> shortly.
                </p>
              </div>
            ) : (
              <form onSubmit={(e) => void handleHandoffSubmit(e)}>
                {handoff.fields.map((field) => (
                  <div key={field.key} className="va-field-group">
                    <label className="va-label" htmlFor={`va-field-${field.key}`}>
                      {field.label}
                    </label>
                    {field.type === "textarea" ? (
                      <textarea
                        id={`va-field-${field.key}`}
                        className="va-textarea"
                        dir="auto"
                        placeholder={field.placeholder}
                        value={handoff.values[field.key] || ""}
                        onChange={(e) => handleHandoffFieldChange(field.key, e.target.value)}
                      />
                    ) : (
                      <input
                        id={`va-field-${field.key}`}
                        className="va-input"
                        type={field.type}
                        dir={field.type === "email" ? "ltr" : "auto"}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={handoff.values[field.key] || ""}
                        onChange={(e) => handleHandoffFieldChange(field.key, e.target.value)}
                      />
                    )}
                  </div>
                ))}

                {handoffError && <p className="va-handoff-err">{handoffError}</p>}

                <div className="va-handoff-actions">
                  <button
                    type="submit"
                    className="va-btn-submit"
                    disabled={submittingHandoff}
                  >
                    {submittingHandoff ? "Sending..." : "Send request"}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

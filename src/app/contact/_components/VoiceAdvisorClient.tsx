"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, PhoneOff } from "lucide-react";

type CallState =
  | "idle"
  | "connecting"
  | "listening"
  | "thinking"
  | "speaking";

const INPUT_SAMPLE_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

const ADVISOR_PROMPT = `You are a calm, executive Palama Solutions Advisor speaking with visitors on the Palama website.
Speak concisely and naturally in a conversational tone: keep answers focused (2 to 4 crisp sentences), never output markdown or bullet formatting.
Accurate facts about Palama:
- Palama Co-Worker is our native Windows desktop workstation distributed through the Microsoft Store (with a macOS waitlist on the download page). It operates directly across browser, terminal, files, and local apps with permission gates and a compact command bar.
- Palama Browser is our Chromium-based Windows browser featuring an embedded AI assistant side drawer, structured comparison tables, inline Co-Worker connectors, unified account quota, and remote control via Telegram channels.
- Palama is designed with sandboxed execution boundaries, user-controlled permissions, and explicit approval gates on sensitive actions.
- The Creator Program is open to tech, productivity, and UGC creators showcasing real workflows.
If a visitor wants enterprise rollout guidance, ask one brief scoping question about their team size, OS environment, or primary workflows. Never fabricate pricing or unavailable certifications.`;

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

export default function VoiceAdvisorClient({
  variant = "contact",
}: {
  variant?: "contact" | "sales";
}) {
  const [callState, setCallState] = useState<CallState>("idle");
  const [muted, setMuted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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
        const size = 296;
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

          // Whisper-soft radial atmospheric field
          const auraAlpha =
            state === "idle"
              ? 0.075
              : state === "speaking" || state === "listening"
                ? 0.18 + smoothLevel * 0.18
                : 0.13;
          const aura = ctx.createRadialGradient(cx, cy, 38, cx, cy, 142);
          aura.addColorStop(0, `rgba(255, 255, 255, ${auraAlpha.toFixed(3)})`);
          aura.addColorStop(0.55, `rgba(255, 255, 255, ${(auraAlpha * 0.28).toFixed(3)})`);
          aura.addColorStop(1, "rgba(255, 255, 255, 0)");
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(cx, cy, 142, 0, Math.PI * 2);
          ctx.fill();

          // Concentric delicate acoustic rings
          for (let ring = 0; ring < 3; ring += 1) {
            const baseR = 74 + ring * 18;
            ctx.beginPath();
            const points = 96;
            for (let p = 0; p <= points; p += 1) {
              const theta = (p / points) * Math.PI * 2;
              let disp = 0;
              if (bins && bins.length > 0) {
                const bIdx = Math.floor(((p % (points / 2)) / (points / 2)) * Math.min(32, bins.length - 1));
                disp = (bins[bIdx] / 255) * (10 - ring * 2.4);
              } else {
                const waveScale = state === "idle" ? 1.4 : 4 + smoothLevel * 12;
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

          // Center obsidian glass disc
          const coreR = 54 + smoothLevel * 3;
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
      if (
        activeSourcesRef.current.size === 0 &&
        callStateRef.current === "speaking"
      ) {
        setCallState("listening");
      }
    };
    source.start(startTime);
  }, []);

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
                temperature: 0.55,
              },
              prompt: ADVISOR_PROMPT,
            },
            speak: {
              provider: {
                type: "deepgram",
                version: "v1",
                model: "aura-2-thalia-en",
              },
            },
            greeting:
              "Hello, welcome to Palama. What are you looking to build or deploy?",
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
                setCallState("listening");
                break;
              case "AgentThinking":
                setCallState("thinking");
                break;
              case "AgentStartedSpeaking":
                setCallState("speaking");
                break;
              case "AgentAudioDone":
                if (activeSourcesRef.current.size === 0) {
                  setCallState("listening");
                }
                break;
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
    [cleanupCall, schedulePcmAudio, stopScheduledAudio]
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
          overflow: hidden;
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
          max-width: 560px;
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
          margin: 0 0 24px;
        }
        .va-orb-trigger {
          position: relative;
          width: 296px;
          height: 296px;
          border: none;
          background: transparent;
          padding: 0;
          margin: 0 0 20px;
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
          margin-bottom: 24px;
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
          border: 1px solid rgba(255,255,255,0.18);
          background: rgba(255,255,255,0.06);
          color: #ffffff;
          font-size: 0.88rem;
          font-weight: 500;
          font-family: inherit;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          cursor: pointer;
          transition: border-color 0.18s ease, background 0.18s ease;
        }
        .va-end-pill:hover {
          border-color: rgba(255,255,255,0.38);
          background: rgba(255,255,255,0.12);
        }
        .va-notice {
          margin-top: 18px;
          font-size: 0.82rem;
          color: #a1a1aa;
          max-width: 360px;
          line-height: 1.5;
        }
        @media (max-width: 560px) {
          .va-root {
            padding: calc(var(--nav-height) + 18px) 16px 48px;
          }
          .va-orb-trigger {
            width: 248px;
            height: 248px;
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
      </div>
    </main>
  );
}

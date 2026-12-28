import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  RotateCcw,
  ScanFace,
} from "lucide-react";
import type { BodyLanguageResult, CustomInterview, LiveReport } from "../types";
import { fetchAIWithResilience } from "../utils/aiClient";
import { getOfflineLiveReport } from "../data/offlineBank";
import {
  AvatarFace,
  type AvatarExpression,
  type AvatarGender,
  type AvatarRole,
} from "./AvatarFace";

export interface LiveTurn {
  id: string;
  speaker: "ai" | "user";
  text: string;
  mizo?: string;
}

interface LiveVoiceSessionProps {
  mode: "conversation" | "interview" | "custom_interview";
  avatarRole: AvatarRole;
  avatarGender: AvatarGender;
  scenario?: string;
  interviewType?: "Hostel" | "College" | "Job";
  interviewStyle?: "practice" | "real";
  customInterview?: CustomInterview;
  title: string;
  subtitleMz: string;
  onClose: () => void;
  onReportReady?: (report: LiveReport) => void;
}

function pcmFloatToBase64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i += 1) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToFloat32(base64: string): Float32Array {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const count = Math.floor(bytes.length / 2);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

function detectExpressionFromText(text: string): AvatarExpression {
  const lower = text.toLowerCase();
  if (
    lower.includes("repeat that") ||
    lower.includes("say that again") ||
    lower.includes("didn't catch") ||
    lower.includes("unclear") ||
    lower.includes("sorry, i didn't")
  ) {
    return "confused";
  }
  if (
    lower.includes("good morning") ||
    lower.includes("take your seat") ||
    lower.includes("welcome") ||
    lower.includes("nice to meet")
  ) {
    return "greeting";
  }
  if (
    lower.includes("great") ||
    lower.includes("good job") ||
    lower.includes("well done") ||
    lower.includes("nice") ||
    lower.includes("thank you") ||
    lower.includes("wonderful") ||
    lower.includes("happy") ||
    lower.includes("tha lutuk")
  ) {
    return "smile";
  }
  return "neutral";
}

export function LiveVoiceSession({
  mode,
  avatarRole,
  avatarGender,
  scenario = "shop",
  interviewType = "Job",
  interviewStyle = "practice",
  customInterview,
  title,
  subtitleMz,
  onClose,
  onReportReady,
}: LiveVoiceSessionProps) {
  const [status, setStatus] = useState<"connecting" | "live" | "ended" | "error">("connecting");
  const [errorMz, setErrorMz] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyResult, setBodyResult] = useState<BodyLanguageResult | null>(null);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [expression, setExpression] = useState<AvatarExpression>("greeting");
  const [turns, setTurns] = useState<LiveTurn[]>([]);
  const [liveAiBuffer, setLiveAiBuffer] = useState("");
  const [liveUserBuffer, setLiveUserBuffer] = useState("");
  const [silenceCount, setSilenceCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [report, setReport] = useState<LiveReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const mutedRef = useRef(false);
  const aiSpeakingRef = useRef(false);
  const aiBufferRef = useRef("");
  const userBufferRef = useRef("");
  const lastActivityRef = useRef(Date.now());
  const userSpeechFadeRef = useRef<number | null>(null);
  const hintSentForTurnRef = useRef(false);
  const turnsRef = useRef<LiveTurn[]>([]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  // Attach self camera stream whenever toggled on
  useEffect(() => {
    if (cameraOn && videoElRef.current && camStreamRef.current) {
      videoElRef.current.srcObject = camStreamRef.current;
    }
  }, [cameraOn]);

  const stopCamera = useCallback(() => {
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    if (videoElRef.current) {
      videoElRef.current.srcObject = null;
    }
    setCameraOn(false);
  }, []);

  const toggleCamera = async () => {
    setCameraError(null);
    if (cameraOn) {
      stopCamera();
      return;
    }
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false,
      });
      camStreamRef.current = camStream;
      setCameraOn(true);
    } catch {
      setCameraError("Camera permission denied. Please allow camera access in browser settings.");
    }
  };

  // Real-time lip-sync animation loop driven by AnalyserNode volume
  useEffect(() => {
    const dataArray = new Uint8Array(64);
    const tick = () => {
      if (analyserRef.current && aiSpeakingRef.current) {
        analyserRef.current.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i += 1) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        const mapped = Math.min(1, Math.max(0, (rms - 0.015) * 6.5));
        setMouthOpen(mapped);
      } else {
        setMouthOpen(0);
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stopAllPlayback = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
    aiSpeakingRef.current = false;
    setAiSpeaking(false);
    setMouthOpen(0);
  }, []);

  const translateTurn = useCallback(async (turnId: string, englishText: string) => {
    try {
      const data = await fetchAIWithResilience<{ mizo?: string }>({
        endpoint: "/api/translate-subtitle",
        body: { text: englishText },
        cacheNamespace: "subtitle_mz",
        ttlMs: 1000 * 60 * 60 * 24 * 30,
        timeoutMs: 12_000,
        fallback: () => ({ mizo: "" }),
      });
      if (data.mizo) {
        setTurns((prev) =>
          prev.map((t) => (t.id === turnId ? { ...t, mizo: data.mizo } : t))
        );
      }
    } catch {
      // Keep English subtitle cleanly
    }
  }, []);

  const flushAiTurn = useCallback(() => {
    const text = aiBufferRef.current.trim();
    aiBufferRef.current = "";
    setLiveAiBuffer("");
    if (text) {
      const id = `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setExpression(detectExpressionFromText(text));
      setTurns((prev) => [...prev, { id, speaker: "ai", text }]);
      translateTurn(id, text);
    }
  }, [translateTurn]);

  const flushUserTurn = useCallback(() => {
    const text = userBufferRef.current.trim();
    userBufferRef.current = "";
    setLiveUserBuffer("");
    if (text) {
      const id = `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setTurns((prev) => [...prev, { id, speaker: "user", text }]);
    }
  }, []);

  const cleanupMedia = useCallback(() => {
    stopAllPlayback();
    stopCamera();
    try {
      processorRef.current?.disconnect();
      processorRef.current = null;
    } catch {
      // ignore
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    try {
      inputCtxRef.current?.close();
      outputCtxRef.current?.close();
    } catch {
      // ignore
    }
    inputCtxRef.current = null;
    outputCtxRef.current = null;
    analyserRef.current = null;
    try {
      wsRef.current?.close();
      wsRef.current = null;
    } catch {
      // ignore
    }
  }, [stopAllPlayback, stopCamera]);

  const playChunk = useCallback((base64: string) => {
    const ctx = outputCtxRef.current;
    const analyser = analyserRef.current;
    if (!ctx || !analyser) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => undefined);
    }
    const floatData = base64ToFloat32(base64);
    if (floatData.length === 0) return;

    const buffer = ctx.createBuffer(1, floatData.length, 24000);
    buffer.getChannelData(0).set(floatData);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(analyser);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.02, nextStartTimeRef.current);
    src.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(src);

    aiSpeakingRef.current = true;
    setAiSpeaking(true);
    setUserSpeaking(false);
    lastActivityRef.current = Date.now();
    hintSentForTurnRef.current = false;

    src.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((x) => x !== src);
      if (activeSourcesRef.current.length === 0) {
        aiSpeakingRef.current = false;
        setAiSpeaking(false);
        setMouthOpen(0);
        setExpression((cur) => (cur === "confused" ? "confused" : "listening"));
        lastActivityRef.current = Date.now();
      }
    };
  }, []);

  // Connect WebSocket + Mic + Output Analyser
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const inputCtx = new AudioContext({ sampleRate: 16000 });
        const outputCtx = new AudioContext({ sampleRate: 24000 });
        const analyser = outputCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.45;
        analyser.connect(outputCtx.destination);

        inputCtxRef.current = inputCtx;
        outputCtxRef.current = outputCtx;
        analyserRef.current = analyser;
        nextStartTimeRef.current = outputCtx.currentTime;

        let sessionId = "";
        if (mode === "custom_interview" && customInterview) {
          const regRes = await fetch("/api/custom-live-session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(customInterview),
          });
          const regData = (await regRes.json()) as { sessionId?: string; error?: string };
          if (!regRes.ok || !regData.sessionId) {
            throw new Error(regData.error || "Could not prepare custom interview session.");
          }
          sessionId = regData.sessionId;
        }

        const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
        const params = new URLSearchParams({
          mode,
          scenario,
          type: interviewType,
          style: customInterview ? customInterview.personality : interviewStyle,
          gender: avatarGender,
          ...(sessionId ? { sessionId } : {}),
        });
        const ws = new WebSocket(`${proto}//${window.location.host}/ws/live?${params.toString()}`);
        wsRef.current = ws;

        ws.onopen = () => {
          setStatus("live");
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          // Keep mic active even while AI speaks so user can interrupt anytime!
          processor.onaudioprocess = (e) => {
            if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
            const channel = e.inputBuffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < channel.length; i += 8) {
              sum += Math.abs(channel[i]);
            }
            const avg = sum / (channel.length / 8);
            if (avg > 0.026) {
              lastActivityRef.current = Date.now();
              hintSentForTurnRef.current = false;
              setSilenceCount(0);
              setUserSpeaking(true);
              if (!aiSpeakingRef.current) {
                setExpression("listening");
              }
              if (userSpeechFadeRef.current) window.clearTimeout(userSpeechFadeRef.current);
              userSpeechFadeRef.current = window.setTimeout(() => {
                setUserSpeaking(false);
              }, 700);
            }
            ws.send(JSON.stringify({ type: "audio", data: pcmFloatToBase64(channel) }));
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
        };

        ws.onmessage = (event) => {
          const msg = JSON.parse(event.data) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
          };

          if (msg.type === "audio" && msg.data) {
            playChunk(msg.data);
          } else if (msg.type === "interrupted") {
            stopAllPlayback();
            flushAiTurn();
            setExpression("listening");
          } else if (msg.type === "input_transcript" && msg.text) {
            lastActivityRef.current = Date.now();
            hintSentForTurnRef.current = false;
            userBufferRef.current = `${userBufferRef.current} ${msg.text}`.trim();
            setLiveUserBuffer(userBufferRef.current);
          } else if (msg.type === "output_transcript" && msg.text) {
            if (userBufferRef.current) flushUserTurn();
            aiBufferRef.current = `${aiBufferRef.current} ${msg.text}`.trim();
            setLiveAiBuffer(aiBufferRef.current);
            setExpression(detectExpressionFromText(aiBufferRef.current));
          } else if (msg.type === "turn_complete") {
            flushUserTurn();
            flushAiTurn();
            lastActivityRef.current = Date.now();
          } else if (msg.type === "error") {
            setErrorMz(msg.message || "Live voice connection harsatna a awm.");
            setStatus("error");
          }
        };

        ws.onerror = () => {
          if (!cancelled) {
            setErrorMz("Live voice server nen inzawm a theih loh.");
            setStatus("error");
          }
        };
      } catch {
        if (!cancelled) {
          setErrorMz("Microphone phalna pe hmasa rawh (browser settings-ah allow rawh).");
          setStatus("error");
        }
      }
    }

    init();
    return () => {
      cancelled = true;
      if (userSpeechFadeRef.current) window.clearTimeout(userSpeechFadeRef.current);
      cleanupMedia();
    };
  }, [
    mode,
    scenario,
    interviewType,
    interviewStyle,
    customInterview,
    avatarGender,
    cleanupMedia,
    flushAiTurn,
    flushUserTurn,
    playChunk,
    stopAllPlayback,
  ]);

  // Call duration timer
  useEffect(() => {
    if (status !== "live") return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [status]);

  // 5-second silence auto-hint
  useEffect(() => {
    if (status !== "live") return;
    const interval = window.setInterval(() => {
      if (aiSpeakingRef.current || mutedRef.current) {
        lastActivityRef.current = Date.now();
        setSilenceCount(0);
        return;
      }
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      setSilenceCount(Math.min(5, elapsedSec));
      if (
        elapsedSec >= 5 &&
        !hintSentForTurnRef.current &&
        wsRef.current?.readyState === WebSocket.OPEN
      ) {
        hintSentForTurnRef.current = true;
        setExpression("smile");
        wsRef.current.send(JSON.stringify({ type: "silence_hint" }));
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const sendAction = (type: "manual_hint" | "repeat_slow") => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      hintSentForTurnRef.current = true;
      lastActivityRef.current = Date.now();
      setExpression(type === "repeat_slow" ? "thinking" : "smile");
      wsRef.current.send(JSON.stringify({ type }));
    }
  };

  const handleEndAndReport = async () => {
    flushUserTurn();
    flushAiTurn();
    cleanupMedia();
    setExpression("smile");
    setStatus("ended");

    const finalTurns = [
      ...turnsRef.current,
      ...(userBufferRef.current
        ? [{ id: "u-end", speaker: "user" as const, text: userBufferRef.current }]
        : []),
      ...(aiBufferRef.current
        ? [{ id: "a-end", speaker: "ai" as const, text: aiBufferRef.current }]
        : []),
    ];

    if (finalTurns.length === 0) return;

    setReportLoading(true);
    setReportError(null);
    try {
      const reportBody = {
        mode: mode === "custom_interview" ? "interview" : mode,
        context:
          mode === "custom_interview" && customInterview
            ? `${customInterview.interviewType} — ${customInterview.jobRole || customInterview.title} (${customInterview.personality}, ${customInterview.difficulty})`
            : mode === "interview"
            ? `${interviewType} (${interviewStyle})`
            : scenario,
        turns: finalTurns,
      };
      const parsed = await fetchAIWithResilience<LiveReport>({
        endpoint: "/api/live-report",
        body: reportBody,
        cacheNamespace: "live_report",
        fallback: () => getOfflineLiveReport(finalTurns),
      });
      setReport(parsed);
      onReportReady?.(parsed);
    } catch {
      const fb = getOfflineLiveReport(finalTurns);
      setReport(fb);
      onReportReady?.(fb);
    } finally {
      setReportLoading(false);
    }
  };

  const handleAssessBodyLanguage = async () => {
    const video = videoElRef.current;
    if (!cameraOn || !video || video.videoWidth === 0) {
      setBodyError("Body language check nan Camera On hmasa rawh.");
      return;
    }
    setBodyLoading(true);
    setBodyError(null);
    try {
      const canvas = document.createElement("canvas");
      const maxW = 640;
      const scale = Math.min(1, maxW / video.videoWidth);
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas failed");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL("image/jpeg", 0.78).split(",")[1] || "";

      const res = await fetch("/api/body-language", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: "image/jpeg" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBodyError(data.error || "Body language check a theih loh.");
      } else {
        setBodyResult(data as BodyLanguageResult);
      }
    } catch {
      setBodyError("Internet check la bei leh rawh.");
    } finally {
      setBodyLoading(false);
    }
  };

  // Latest AI & user subtitle lines for clean video-call display
  const lastAiTurn = [...turns].reverse().find((t) => t.speaker === "ai");
  const displayAiText = liveAiBuffer || lastAiTurn?.text || "";
  const displayAiMizo = !liveAiBuffer ? lastAiTurn?.mizo : undefined;

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");
  const durationLabel = customInterview
    ? `${mm}:${ss} / ${String(customInterview.durationMinutes).padStart(2, "0")}:00`
    : `${mm}:${ss}`;

  const speakingLabel =
    status === "connecting"
      ? "Connecting..."
      : aiSpeaking
      ? `${avatarRole === "friend" ? "Friend" : "Interviewer"} speaking`
      : userSpeaking
      ? "You are speaking"
      : muted
      ? "Mic off"
      : "Listening...";

  return (
    <div className="rounded-3xl bg-[#11191C] text-white overflow-hidden border border-[#24343A] shadow-lg">
      {/* Top call header */}
      <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-b border-white/10">
        <div className="min-w-0">
          <h2 className="text-base sm:text-lg font-bold truncate">{title}</h2>
          <p className="text-xs text-white/70 truncate">
            {avatarGender === "female" ? "Female" : "Male"} {avatarRole === "friend" ? "Friend" : "Interviewer"} · {subtitleMz}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {status === "live" && (
            <span className="text-xs font-semibold px-2.5 py-1.5 rounded-xl bg-white/10 text-[#B7DDD0] tabular-nums">
              {durationLabel}
            </span>
          )}
          <span className="text-xs font-medium px-3 py-1.5 rounded-xl bg-white/10 text-white whitespace-nowrap">
            {speakingLabel}
          </span>
        </div>
      </div>

      {status === "error" && (
        <div className="m-5 rounded-2xl bg-[#FEE4E2] p-4 flex items-start gap-2.5 text-sm text-[#7A271A]">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-semibold">Live Video Simulator tan a theih rih lo</p>
            <p className="mt-0.5">{errorMz}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3 rounded-lg bg-[#7A271A] text-white text-xs font-semibold cursor-pointer"
          >
            Kir rawh
          </button>
        </div>
      )}

      {(status === "connecting" || status === "live") && (
        <div className="p-4 sm:p-5 space-y-4">
          {/* WhatsApp-style Video Call Stage */}
          <div className="relative mx-auto max-w-md sm:max-w-lg aspect-[4/4.2] w-full rounded-3xl overflow-hidden bg-[#19262B]">
            <AvatarFace
              role={avatarRole}
              gender={avatarGender}
              expression={expression}
              mouthOpen={mouthOpen}
              isSpeaking={aiSpeaking}
              isUserSpeaking={userSpeaking}
            />

            {/* Small User Camera Preview in Corner */}
            <div className="absolute top-3.5 right-3.5 w-24 h-30 sm:w-28 sm:h-36 rounded-2xl overflow-hidden bg-[#0F172A]/85 border border-white/25 shadow-md flex items-center justify-center">
              {cameraOn ? (
                <video
                  ref={videoElRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
              ) : (
                <div className="text-center px-2">
                  <CameraOff className="w-5 h-5 text-white/60 mx-auto mb-1" />
                  <p className="text-[10px] text-white/70">Camera Off</p>
                </div>
              )}
            </div>

            {/* Subtle Silence Hint Counter */}
            {status === "live" && !aiSpeaking && !muted && silenceCount >= 2 && (
              <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-black/55 backdrop-blur-xs text-xs text-white tabular-nums">
                Ngawi: {silenceCount}s / 5s (Mizo hint)
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-center text-xs text-[#FCD34D]">{cameraError}</p>
          )}

          {/* Live Subtitles Directly Below Avatar */}
          <div className="rounded-2xl bg-white/8 border border-white/10 p-4 text-center min-h-[86px] flex flex-col justify-center">
            {displayAiText ? (
              <>
                <p className="text-base sm:text-lg font-semibold text-white leading-snug">
                  {displayAiText}
                </p>
                {displayAiMizo && (
                  <p className="text-sm text-[#B7DDD0] mt-1.5">{displayAiMizo}</p>
                )}
              </>
            ) : (
              <p className="text-sm text-white/70 inline-flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Starting conversation...</span>
              </p>
            )}

            {liveUserBuffer && (
              <p className="mt-2 pt-2 border-t border-white/10 text-xs text-[#FDE68A]">
                You: {liveUserBuffer}
              </p>
            )}
          </div>

          {/* Video Call Control Bar */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`min-h-[48px] px-4 rounded-2xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition ${
                muted
                  ? "bg-[#B42318] text-white"
                  : "bg-white/12 hover:bg-white/20 text-white"
              }`}
              title="Mic on/off"
            >
              {muted ? <MicOff className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
              <span>{muted ? "Mic Off" : "Mic On"}</span>
            </button>

            <button
              type="button"
              onClick={toggleCamera}
              className={`min-h-[48px] px-4 rounded-2xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition ${
                cameraOn
                  ? "bg-[#1B5E4B] text-white"
                  : "bg-white/12 hover:bg-white/20 text-white"
              }`}
              title="Camera on/off"
            >
              {cameraOn ? <Camera className="w-4.5 h-4.5" /> : <CameraOff className="w-4.5 h-4.5" />}
              <span>{cameraOn ? "Cam On" : "Cam Off"}</span>
            </button>

            <button
              type="button"
              onClick={() => sendAction("manual_hint")}
              className="min-h-[48px] px-4 rounded-2xl bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition"
            >
              <HelpCircle className="w-4.5 h-4.5" />
              <span>Help (Mizo)</span>
            </button>

            <button
              type="button"
              onClick={() => sendAction("repeat_slow")}
              className="min-h-[48px] px-4 rounded-2xl bg-white/12 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition"
            >
              <RotateCcw className="w-4.5 h-4.5" />
              <span>Repeat slowly</span>
            </button>

            {cameraOn && (
              <button
                type="button"
                disabled={bodyLoading}
                onClick={handleAssessBodyLanguage}
                className="min-h-[48px] px-4 rounded-2xl bg-[#E8F2EE] text-[#14493A] hover:bg-[#CFE1D9] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition disabled:opacity-60"
                title="Check eye contact, smile, posture, and confidence"
              >
                {bodyLoading ? (
                  <Loader2 className="w-4.5 h-4.5 animate-spin" />
                ) : (
                  <ScanFace className="w-4.5 h-4.5" />
                )}
                <span>Body Check</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleEndAndReport}
              className="min-h-[48px] px-5 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition"
            >
              <PhoneOff className="w-4.5 h-4.5" />
              <span>End</span>
            </button>
          </div>

          {bodyError && (
            <p className="text-center text-xs text-[#FCD34D]">{bodyError}</p>
          )}

          {bodyResult && (
            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2.5 text-white">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#B7DDD0] inline-flex items-center gap-1.5">
                  <ScanFace className="w-4 h-4" />
                  <span>Body Language Assessment</span>
                </p>
                <button
                  type="button"
                  onClick={() => setBodyResult(null)}
                  className="text-xs text-white/60 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  { label: "Eye", val: bodyResult.eyeContact },
                  { label: "Face", val: bodyResult.facialExpression },
                  { label: "Posture", val: bodyResult.posture },
                  { label: "Conf.", val: bodyResult.confidence },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-black/25 py-2">
                    <p className="text-[10px] text-white/70">{s.label}</p>
                    <p className="text-base font-bold text-[#B7DDD0] tabular-nums">{s.val}/10</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-white/90">{bodyResult.overallFeedbackMz}</p>
              {bodyResult.tipsMz.length > 0 && (
                <ul className="space-y-1 text-xs text-white/75 list-disc pl-4">
                  {bodyResult.tipsMz.slice(0, 3).map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Face-to-Face Feedback & Report */}
      {status === "ended" && (
        <div className="bg-white text-[#14211D] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-[#E6EBE5]">
            <div className="w-24 h-24 rounded-2xl overflow-hidden shrink-0">
              <AvatarFace
                role={avatarRole}
                gender={avatarGender}
                expression="smile"
                mouthOpen={0}
                isSpeaking={false}
                isUserSpeaking={false}
                compact
              />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-[#14211D]">
                Interview &amp; Speaking Report
              </h3>
              <p className="text-sm text-[#4E5D57] mt-0.5">
                {report
                  ? report.overallMizoSummary
                  : reportLoading
                  ? "Creating your report... Please wait a moment."
                  : "Great job completing this session!"}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold cursor-pointer shrink-0"
            >
              Back
            </button>
          </div>

          {bodyResult && (
            <div className="rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#14493A]">
                Body Language Assessment (Camera check)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[
                  { label: "Eye Contact", val: bodyResult.eyeContact },
                  { label: "Facial Smile", val: bodyResult.facialExpression },
                  { label: "Posture", val: bodyResult.posture },
                  { label: "Confidence", val: bodyResult.confidence },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-white p-2.5">
                    <p className="text-xs text-[#6C7B75]">{s.label}</p>
                    <p className="text-xl font-bold text-[#1B5E4B] tabular-nums">{s.val}/10</p>
                  </div>
                ))}
              </div>
              <p className="text-sm text-[#2D5A4C]">{bodyResult.overallFeedbackMz}</p>
            </div>
          )}

          {reportLoading && (
            <div className="py-8 text-center text-sm text-[#4E5D57] flex items-center justify-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#1B5E4B]" />
              <span>Calculating scores and feedback...</span>
            </div>
          )}

          {reportError && (
            <div className="rounded-2xl bg-[#FEE4E2] p-4 text-sm text-[#7A271A]">
              {reportError}
            </div>
          )}

          {report && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-2xl bg-[#F6F7F5] p-4 text-center">
                  <p className="text-xs text-[#4E5D57]">Grammar</p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#1B5E4B] tabular-nums">
                    {report.scores.grammar}/10
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F7F5] p-4 text-center">
                  <p className="text-xs text-[#4E5D57]">Pronunciation</p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#1B5E4B] tabular-nums">
                    {report.scores.pronunciation}/10
                  </p>
                </div>
                <div className="rounded-2xl bg-[#F6F7F5] p-4 text-center">
                  <p className="text-xs text-[#4E5D57]">Confidence</p>
                  <p className="text-2xl sm:text-3xl font-bold text-[#1B5E4B] tabular-nums">
                    {report.scores.confidence}/10
                  </p>
                </div>
              </div>

              {report.mistakes.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-base font-semibold text-[#14211D]">
                    Mistakes &amp; Corrections
                  </h4>
                  {report.mistakes.map((m, i) => (
                    <div key={i} className="rounded-2xl bg-[#F6F7F5] p-4 space-y-1">
                      <p className="text-sm text-[#B42318] line-through">{m.wrong}</p>
                      <p className="text-base font-semibold text-[#1B5E4B]">{m.right}</p>
                      <p className="text-xs text-[#4E5D57]">{m.mizoExplanation}</p>
                    </div>
                  ))}
                </div>
              )}

              {report.correctSentences.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-base font-semibold text-[#14211D] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1B5E4B]" />
                    <span>Better Answers &amp; Sentences</span>
                  </h4>
                  {report.correctSentences.map((s, i) => (
                    <div key={i} className="rounded-2xl bg-[#F6F7F5] p-3.5">
                      <p className="text-sm font-semibold text-[#14211D]">{s.en}</p>
                      {s.mz && <p className="text-xs text-[#4E5D57]">{s.mz}</p>}
                    </div>
                  ))}
                </div>
              )}

              {report.newWords.length > 0 && (
                <div>
                  <h4 className="text-base font-semibold text-[#14211D] mb-2">
                    New Words to Remember
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {report.newWords.map((w, i) => (
                      <div key={i} className="rounded-xl bg-[#F6F7F5] px-3.5 py-2.5 flex justify-between gap-2 text-sm">
                        <span className="font-semibold text-[#14211D]">{w.word}</span>
                        <span className="text-[#1B5E4B]">{w.mizo}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

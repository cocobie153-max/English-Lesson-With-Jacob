import { useCallback, useEffect, useRef, useState } from "react";
import {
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
  Send,
  Volume2,
} from "lucide-react";
import type { BodyLanguageResult, CustomInterview, LiveReport } from "../types";
import { fetchAIWithResilience } from "../utils/aiClient";
import { getOfflineLiveReport, getOfflineLiveTurn } from "../data/offlineBank";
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

interface LiveTurnResponse {
  reply: string;
  mizo: string;
  expression?: AvatarExpression;
  done?: boolean;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function pickBrowserVoice(gender: AvatarGender): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = english.length > 0 ? english : voices;

  const femaleHints = ["female", "samantha", "karen", "moira", "zira", "victoria", "fiona", "tessa", "aria", "jenny", "google uk english female"];
  const maleHints = ["male", "daniel", "david", "alex", "fred", "mark", "guy", "rishi", "google uk english male"];
  const hints = gender === "female" ? femaleHints : maleHints;

  for (const h of hints) {
    const found = pool.find((v) => v.name.toLowerCase().includes(h));
    if (found) return found;
  }
  return pool.find((v) => v.lang === "en-IN" || v.lang === "en-GB" || v.lang === "en-US") || pool[0];
}

function detectExpressionFromText(text: string): AvatarExpression {
  const lower = text.toLowerCase();
  if (
    lower.includes("repeat that") ||
    lower.includes("say that again") ||
    lower.includes("didn't catch") ||
    lower.includes("unclear")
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
    lower.includes("thank you") ||
    lower.includes("wonderful") ||
    lower.includes("happy")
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
  const [status, setStatus] = useState<"connecting" | "live" | "ended">("connecting");
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyResult, setBodyResult] = useState<BodyLanguageResult | null>(null);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [expression, setExpression] = useState<AvatarExpression>("greeting");
  const [turns, setTurns] = useState<LiveTurn[]>([]);
  const [liveUserBuffer, setLiveUserBuffer] = useState("");
  const [typedReply, setTypedReply] = useState("");
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [micNote, setMicNote] = useState<string | null>(null);
  const [silenceCount, setSilenceCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [report, setReport] = useState<LiveReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const mouthPulseRef = useRef(0);
  const mutedRef = useRef(false);
  const aiSpeakingRef = useRef(false);
  const aiThinkingRef = useRef(false);
  const statusRef = useRef<"connecting" | "live" | "ended">("connecting");
  const mountedRef = useRef(true);
  const turnsRef = useRef<LiveTurn[]>([]);
  const pendingTranscriptRef = useRef("");
  const submitTimerRef = useRef<number | null>(null);
  const lastActivityRef = useRef(Date.now());
  const hintSentForTurnRef = useRef(false);
  const requestTurnRef = useRef<
    ((action: "start" | "reply" | "silence_hint" | "manual_hint" | "repeat_slow", userText?: string) => Promise<void>) | null
  >(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    if (cameraOn && videoElRef.current && camStreamRef.current) {
      videoElRef.current.srcObject = camStreamRef.current;
    }
  }, [cameraOn]);

  // Preload browser voices
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
      const onVoices = () => window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener?.("voiceschanged", onVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.("voiceschanged", onVoices);
      };
    }
  }, []);

  // Smooth avatar lip-sync animation while SpeechSynthesis speaks
  useEffect(() => {
    const tick = (ts: number) => {
      if (aiSpeakingRef.current) {
        const wave =
          Math.abs(Math.sin(ts / 95)) * 0.55 +
          Math.abs(Math.sin(ts / 155 + 1.2)) * 0.35;
        const boost = mouthPulseRef.current;
        mouthPulseRef.current = Math.max(0, boost - 0.08);
        setMouthOpen(Math.min(1, 0.14 + wave + boost * 0.25));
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

  const stopRecognition = useCallback(() => {
    if (submitTimerRef.current) {
      window.clearTimeout(submitTimerRef.current);
      submitTimerRef.current = null;
    }
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {
        // ignore
      }
    }
    setUserSpeaking(false);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    aiSpeakingRef.current = false;
    setAiSpeaking(false);
    setMouthOpen(0);
  }, []);

  const startRecognition = useCallback(() => {
    if (
      !mountedRef.current ||
      statusRef.current !== "live" ||
      mutedRef.current ||
      aiSpeakingRef.current ||
      aiThinkingRef.current
    ) {
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    if (recRef.current) return;

    try {
      const rec = new Ctor();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      pendingTranscriptRef.current = "";

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let finalText = "";
        let interimText = "";
        for (let i = 0; i < event.results.length; i++) {
          const r = event.results[i];
          const txt = r[0]?.transcript || "";
          if (r.isFinal) finalText += `${txt} `;
          else interimText += `${txt} `;
        }
        const combined = `${finalText}${interimText}`.trim();
        if (combined) {
          lastActivityRef.current = Date.now();
          hintSentForTurnRef.current = false;
          setSilenceCount(0);
          setUserSpeaking(true);
          setExpression("listening");
          pendingTranscriptRef.current = combined;
          setLiveUserBuffer(combined);

          if (submitTimerRef.current) window.clearTimeout(submitTimerRef.current);
          // Submit smoothly after 1.5s natural pause
          submitTimerRef.current = window.setTimeout(() => {
            const toSend = pendingTranscriptRef.current.trim();
            if (toSend && statusRef.current === "live" && !aiThinkingRef.current) {
              pendingTranscriptRef.current = "";
              setLiveUserBuffer("");
              stopRecognition();
              requestTurnRef.current?.("reply", toSend);
            }
          }, 1500);
        }
      };

      rec.onerror = (e: { error: string }) => {
        if (e.error === "not-allowed" || e.error === "service-not-allowed") {
          setMicNote("Mic blocked — you can type your reply below.");
          setMuted(true);
          mutedRef.current = true;
        }
        recRef.current = null;
      };

      rec.onend = () => {
        recRef.current = null;
        if (
          mountedRef.current &&
          statusRef.current === "live" &&
          !mutedRef.current &&
          !aiSpeakingRef.current &&
          !aiThinkingRef.current
        ) {
          // Gently keep listening
          window.setTimeout(() => {
            startRecognition();
          }, 300);
        }
      };

      recRef.current = rec;
      rec.start();
    } catch {
      recRef.current = null;
    }
  }, [stopRecognition]);

  const speakLine = useCallback(
    (text: string, rate = 0.94) => {
      stopSpeaking();
      stopRecognition();
      if (!text.trim() || typeof window === "undefined" || !("speechSynthesis" in window)) {
        lastActivityRef.current = Date.now();
        startRecognition();
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickBrowserVoice(avatarGender);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = "en-US";
      }
      utter.rate = rate;
      utter.pitch = avatarGender === "female" ? 1.04 : 0.94;

      utter.onstart = () => {
        aiSpeakingRef.current = true;
        setAiSpeaking(true);
        setUserSpeaking(false);
        lastActivityRef.current = Date.now();
        hintSentForTurnRef.current = false;
      };

      utter.onboundary = () => {
        mouthPulseRef.current = 1;
      };

      const finish = () => {
        aiSpeakingRef.current = false;
        setAiSpeaking(false);
        setMouthOpen(0);
        setExpression((cur) => (cur === "confused" ? "confused" : "listening"));
        lastActivityRef.current = Date.now();
        if (mountedRef.current && statusRef.current === "live" && !mutedRef.current) {
          window.setTimeout(() => startRecognition(), 250);
        }
      };

      utter.onend = finish;
      utter.onerror = finish;

      try {
        window.speechSynthesis.speak(utter);
      } catch {
        finish();
      }
    },
    [avatarGender, startRecognition, stopRecognition, stopSpeaking]
  );

  const requestTurn = useCallback(
    async (
      action: "start" | "reply" | "silence_hint" | "manual_hint" | "repeat_slow",
      userText?: string
    ) => {
      if (!mountedRef.current || statusRef.current === "ended") return;
      stopSpeaking();
      stopRecognition();

      let currentHistory = [...turnsRef.current];
      if (action === "reply" && userText?.trim()) {
        const userTurn: LiveTurn = {
          id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          speaker: "user",
          text: userText.trim(),
        };
        currentHistory = [...currentHistory, userTurn];
        setTurns(currentHistory);
        turnsRef.current = currentHistory;
      }

      aiThinkingRef.current = true;
      setAiThinking(true);
      setExpression(action === "repeat_slow" ? "thinking" : action === "manual_hint" ? "smile" : "thinking");
      lastActivityRef.current = Date.now();
      setSilenceCount(0);

      const cleanHistory = currentHistory.map((t) => ({ speaker: t.speaker, text: t.text }));

      try {
        const data = await fetchAIWithResilience<LiveTurnResponse>({
          endpoint: "/api/live-turn",
          body: {
            mode,
            scenario,
            interviewType,
            interviewStyle: customInterview ? customInterview.personality : interviewStyle,
            gender: avatarGender,
            customInterview: mode === "custom_interview" ? customInterview : undefined,
            action,
            history: cleanHistory,
            userText: userText?.trim() || "",
          },
          cacheNamespace: `live_turn_${mode}_${action}`,
          cacheKeyData: {
            mode,
            scenario,
            interviewType,
            action,
            userText: userText?.trim() || "",
            lastAi: [...cleanHistory].reverse().find((t) => t.speaker === "ai")?.text || "",
            turnCount: cleanHistory.length,
          },
          bypassCache: action === "reply",
          timeoutMs: 20_000,
          fallback: () =>
            getOfflineLiveTurn({
              mode,
              scenario,
              interviewType,
              action,
              history: cleanHistory,
              customQuestions: customInterview?.questions.map((q) => q.q),
              greeting: customInterview?.greeting,
            }),
        });

        if (!mountedRef.current) return;

        const replyText = (data.reply || "").trim() || "Could you please repeat that?";
        const aiTurn: LiveTurn = {
          id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          speaker: "ai",
          text: replyText,
          mizo: data.mizo || "",
        };

        if (action !== "repeat_slow") {
          setTurns((prev) => [...prev, aiTurn]);
          turnsRef.current = [...turnsRef.current, aiTurn];
        } else if (turnsRef.current.length === 0) {
          setTurns([aiTurn]);
          turnsRef.current = [aiTurn];
        }

        setExpression(data.expression || detectExpressionFromText(replyText));
        setStatus("live");
        statusRef.current = "live";
        aiThinkingRef.current = false;
        setAiThinking(false);
        speakLine(replyText, action === "repeat_slow" ? 0.68 : 0.94);
      } catch {
        if (!mountedRef.current) return;
        const fb = getOfflineLiveTurn({
          mode,
          scenario,
          interviewType,
          action,
          history: cleanHistory,
          customQuestions: customInterview?.questions.map((q) => q.q),
          greeting: customInterview?.greeting,
        });
        const aiTurn: LiveTurn = {
          id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          speaker: "ai",
          text: fb.reply,
          mizo: fb.mizo,
        };
        setTurns((prev) => [...prev, aiTurn]);
        turnsRef.current = [...turnsRef.current, aiTurn];
        setExpression(fb.expression);
        setStatus("live");
        statusRef.current = "live";
        aiThinkingRef.current = false;
        setAiThinking(false);
        speakLine(fb.reply, action === "repeat_slow" ? 0.68 : 0.94);
      }
    },
    [
      avatarGender,
      customInterview,
      interviewStyle,
      interviewType,
      mode,
      scenario,
      speakLine,
      stopRecognition,
      stopSpeaking,
    ]
  );

  useEffect(() => {
    requestTurnRef.current = requestTurn;
  }, [requestTurn]);

  // Start immediately with zero WebSocket setup!
  useEffect(() => {
    mountedRef.current = true;
    statusRef.current = "live";
    setStatus("live");
    if (!getSpeechRecognitionCtor()) {
      setMicNote("Voice input not supported in this browser — use the reply box below.");
    }
    requestTurnRef.current?.("start");

    return () => {
      mountedRef.current = false;
      stopSpeaking();
      stopRecognition();
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle mic cleanly (interrupts AI voice if user taps Mic to speak)
  const handleToggleMic = () => {
    if (muted) {
      setMuted(false);
      mutedRef.current = false;
      setMicNote(null);
      stopSpeaking();
      startRecognition();
    } else {
      setMuted(true);
      mutedRef.current = true;
      stopRecognition();
    }
  };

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
      if (aiSpeakingRef.current || aiThinkingRef.current || mutedRef.current || liveUserBuffer) {
        lastActivityRef.current = Date.now();
        setSilenceCount(0);
        return;
      }
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      setSilenceCount(Math.min(5, elapsed));
      if (elapsed >= 5 && !hintSentForTurnRef.current) {
        hintSentForTurnRef.current = true;
        requestTurnRef.current?.("silence_hint");
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status, liveUserBuffer]);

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

  const handleSendTypedReply = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = typedReply.trim();
    if (!text || aiThinking) return;
    setTypedReply("");
    setLiveUserBuffer("");
    pendingTranscriptRef.current = "";
    requestTurn("reply", text);
  };

  const handleEndAndReport = async () => {
    mountedRef.current = false;
    stopSpeaking();
    stopRecognition();
    stopCamera();
    setExpression("smile");
    statusRef.current = "ended";
    setStatus("ended");

    const finalTurns = [...turnsRef.current];
    if (finalTurns.length === 0) return;

    setReportLoading(true);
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
      setBodyError("Turn Camera On first to run Body Check.");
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

      const data = await fetchAIWithResilience<BodyLanguageResult>({
        endpoint: "/api/body-language",
        body: { imageBase64: base64, mimeType: "image/jpeg" },
        cacheNamespace: "body_lang",
        bypassCache: true,
        fallback: () => ({
          eyeContact: 8,
          facialExpression: 8,
          posture: 8,
          confidence: 8,
          overallFeedbackMz:
            "Keep looking into the camera lens with relaxed shoulders and a gentle smile. (Camera en reng la nui mawi deuh rawh.)",
          tipsMz: [
            "Look near the camera lens when speaking.",
            "Sit straight with relaxed shoulders.",
            "Give a calm, polite smile when greeting.",
          ],
        }),
      });
      setBodyResult(data);
    } catch {
      setBodyError("Could not check body language right now.");
    } finally {
      setBodyLoading(false);
    }
  };

  const lastAiTurn = [...turns].reverse().find((t) => t.speaker === "ai");
  const displayAiText = lastAiTurn?.text || "";
  const displayAiMizo = lastAiTurn?.mizo;

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");
  const durationLabel = customInterview
    ? `${mm}:${ss} / ${String(customInterview.durationMinutes).padStart(2, "0")}:00`
    : `${mm}:${ss}`;

  const speakingLabel = aiThinking
    ? "Thinking..."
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
            {avatarGender === "female" ? "Female" : "Male"}{" "}
            {avatarRole === "friend" ? "Friend" : "Interviewer"} · {subtitleMz}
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
            {status === "live" && !aiSpeaking && !aiThinking && !muted && silenceCount >= 2 && (
              <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-xl bg-black/55 backdrop-blur-xs text-xs text-white tabular-nums">
                Hint in {Math.max(0, 5 - silenceCount)}s
              </div>
            )}
          </div>

          {cameraError && (
            <p className="text-center text-xs text-[#FCD34D]">{cameraError}</p>
          )}
          {micNote && (
            <p className="text-center text-xs text-[#B7DDD0]">{micNote}</p>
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
              onClick={handleToggleMic}
              className={`min-h-[48px] px-4 rounded-2xl text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition ${
                muted
                  ? "bg-[#B42318] text-white"
                  : "bg-white/12 hover:bg-white/20 text-white"
              }`}
              title="Mic on/off"
            >
              {muted ? <MicOff className="w-4.5 h-4.5" /> : <Mic className="w-4.5 h-4.5" />}
              <span>{muted ? "Mic Off" : aiSpeaking ? "Interrupt" : "Mic On"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (lastAiTurn?.text) speakLine(lastAiTurn.text, 0.94);
              }}
              className="min-h-[48px] px-3.5 rounded-2xl bg-white/12 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition"
              title="Replay interviewer voice"
            >
              <Volume2 className="w-4.5 h-4.5" />
              <span className="hidden sm:inline">Replay</span>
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
              disabled={aiThinking}
              onClick={() => requestTurn("manual_hint")}
              className="min-h-[48px] px-4 rounded-2xl bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition disabled:opacity-60"
            >
              <HelpCircle className="w-4.5 h-4.5" />
              <span>Help (Mizo)</span>
            </button>

            <button
              type="button"
              disabled={aiThinking}
              onClick={() => requestTurn("repeat_slow")}
              className="min-h-[48px] px-4 rounded-2xl bg-white/12 hover:bg-white/20 text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition disabled:opacity-60"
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

          {/* Optional Type-to-Reply Bar (works everywhere, even without a microphone) */}
          <form onSubmit={handleSendTypedReply} className="flex gap-2 max-w-lg mx-auto">
            <input
              type="text"
              value={typedReply}
              onChange={(e) => {
                setTypedReply(e.target.value);
                lastActivityRef.current = Date.now();
              }}
              placeholder={
                speechSupported
                  ? "Or type your answer here..."
                  : "Type your answer here and press Send..."
              }
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder:text-white/50 focus:outline-none focus:border-[#B7DDD0]"
            />
            <button
              type="submit"
              disabled={!typedReply.trim() || aiThinking}
              className="min-h-[44px] px-4 rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>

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

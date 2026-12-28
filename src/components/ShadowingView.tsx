import { useRef, useState } from "react";
import { CheckCircle2, Headphones, Mic, Square, ArrowRight } from "lucide-react";
import { SHADOWING_ITEMS } from "../data/examsAndMissionsData";
import type { ShadowingItem } from "../types";
import { generateAIContent } from "../utils/aiGenerate";
import { computeWordMatch, speakText } from "../utils/speech";
import { AIGeneratePanel } from "./AIGeneratePanel";

interface ShadowingViewProps {
  completedIds: string[];
  onComplete: (id: string, scorePct: number) => void;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ShadowingView({ completedIds, onComplete }: ShadowingViewProps) {
  const [idx, setIdx] = useState(0);
  const [aiItems, setAiItems] = useState<ShadowingItem[]>([]);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const [spoken, setSpoken] = useState("");
  const [slowMode, setSlowMode] = useState(true);
  const [result, setResult] = useState<{ score: number; matched: { word: string; ok: boolean }[] } | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);

  const allItems = [...aiItems, ...SHADOWING_ITEMS];
  const safeIdx = idx % allItems.length;
  const item = allItems[safeIdx];
  const isDone = completedIds.includes(item.id);

  const handleGenerate = async ({
    topic,
    level,
    quantity,
    mode,
  }: {
    topic: string;
    level: "Easy" | "Medium" | "Advanced";
    quantity: number;
    mode: "fresh" | "more" | "different";
  }) => {
    setGenLoading(true);
    setGenError(null);
    try {
      const data = await generateAIContent<{
        items: { text: string; mizo: string; tipMz: string }[];
      }>({
        contentType: "listening_practice",
        topic: topic || "Natural spoken English rhythm and pronunciation sentences",
        level,
        quantity,
        previousItems: allItems.map((it) => it.text),
      });
      const stamped: ShadowingItem[] = (data.items || []).map((it, i) => ({
        id: `ai-shadow-${Date.now()}-${i}`,
        text: it.text,
        mizo: it.mizo,
        rhythmTipMz: it.tipMz,
        focusWords: [],
      }));
      setAiItems((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
      setIdx(0);
      setSpoken("");
      setResult(null);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate sentences.");
    } finally {
      setGenLoading(false);
    }
  };

  const startShadow = () => {
    setResult(null);
    setSpoken("");
    setActive(true);

    // Play native English voice simultaneously so the learner shadows in rhythm!
    speakText(item.text, slowMode);

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;

    try {
      const rec = new SR();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      let latest = "";
      rec.onresult = (e) => {
        const parts: string[] = [];
        for (let i = 0; i < e.results.length; i += 1) {
          parts.push(e.results[i][0]?.transcript || "");
        }
        latest = parts.join(" ").trim();
        setSpoken(latest);
      };
      rec.onend = () => {
        setActive(false);
        if (latest) {
          const cmp = computeWordMatch(item.text, latest);
          setResult(cmp);
          onComplete(item.id, cmp.score);
        }
      };
      rec.start();
      recRef.current = rec;
    } catch {
      setActive(false);
    }
  };

  const stopShadow = () => {
    setActive(false);
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    if (spoken.trim()) {
      const cmp = computeWordMatch(item.text, spoken.trim());
      setResult(cmp);
      onComplete(item.id, cmp.score);
    }
  };

  const goNext = () => {
    setIdx((i) => (i + 1) % allItems.length);
    setSpoken("");
    setResult(null);
    setActive(false);
  };

  return (
    <div className="space-y-4 max-w-3xl">
      <AIGeneratePanel
        title="AI Generate Shadowing Sentences"
        description="Practice rhythm and fluency with fresh sentences on any topic"
        placeholder="e.g. Polite greetings, job interview answers, ordering food..."
        suggestions={["Daily fluency", "Interview intro", "Travel talk", "Small talk"]}
        quantityOptions={[3, 5, 8]}
        defaultQuantity={5}
        quantityLabel="Sentences"
        loading={genLoading}
        error={genError}
        hasGenerated={aiItems.length > 0}
        onGenerate={handleGenerate}
        onClear={() => {
          setAiItems([]);
          setIdx(0);
          setResult(null);
          setSpoken("");
        }}
      />

      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#14211D] flex items-center gap-2">
              <Headphones className="w-5 h-5 text-[#1B5E4B]" />
              <span>Shadowing Practice</span>
            </h2>
            <p className="text-sm text-[#4E5D57] mt-1">
              Listen and repeat aloud at the same time to build natural rhythm, fluency, and pronunciation.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#1B5E4B] tabular-nums">
            {safeIdx + 1} / {allItems.length} {isDone ? "✓" : ""}
          </span>
        </div>

        <div className="rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 space-y-2">
          <p className="text-xl sm:text-2xl font-bold text-[#14211D] leading-snug">
            {item.text}
          </p>
          <p className="text-sm text-[#2D5A4C]">{item.mizo}</p>
          <p className="text-xs text-[#14493A] pt-1">
            <strong>Rhythm Tip:</strong> {item.rhythmTipMz}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-[#EEF1EC] rounded-xl">
            <button
              type="button"
              onClick={() => setSlowMode(true)}
              className={`px-3.5 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                slowMode ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
              }`}
            >
              Muang (Slow)
            </button>
            <button
              type="button"
              onClick={() => setSlowMode(false)}
              className={`px-3.5 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer ${
                !slowMode ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
              }`}
            >
              Normal
            </button>
          </div>

          {!active ? (
            <button
              type="button"
              onClick={startShadow}
              className="min-h-[48px] px-5 rounded-xl bg-[#1B5E4B] text-white font-semibold text-sm inline-flex items-center gap-2 hover:bg-[#14493A] cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>Play &amp; Shadow Rualin</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopShadow}
              className="min-h-[48px] px-5 rounded-xl bg-[#B42318] text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop &amp; Compare</span>
            </button>
          )}

          <button
            type="button"
            onClick={goNext}
            className="min-h-[48px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>A dawtleh</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {spoken && (
          <div className="rounded-2xl bg-[#F6F7F5] p-4 space-y-1">
            <p className="text-xs font-medium text-[#6C7B75]">I sawi ri:</p>
            <p className="text-base font-medium text-[#14211D]">{spoken}</p>
          </div>
        )}

        {result && (
          <div className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold text-[#14211D] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4.5 h-4.5 text-[#1B5E4B]" />
                <span>Inmil zat (Match score)</span>
              </p>
              <span className="text-2xl font-bold text-[#1B5E4B] tabular-nums">
                {result.score}%
              </span>
            </div>
            <p className="text-sm text-[#35443E]">
              {result.score >= 85
                ? "Excellent! Smooth rhythm and very clear pronunciation."
                : result.score >= 60
                ? "Good job! Repeat the red words below once more."
                : "Keep trying! Switch to Slow mode and follow along gently."}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {result.matched.map((m, i) => (
                <span
                  key={`${m.word}-${i}`}
                  className={`px-2 py-0.5 rounded-lg text-xs font-medium ${
                    m.ok ? "bg-[#E2EFE9] text-[#14493A]" : "bg-[#FEE4E2] text-[#B42318]"
                  }`}
                >
                  {m.word}
                </span>
              ))}
            </div>
            {result.matched.some((m) => !m.ok) && (
              <p className="text-xs text-[#B42318]">
                Sawi fiah leh tur:{" "}
                <strong>
                  {result.matched
                    .filter((m) => !m.ok)
                    .map((m) => m.word)
                    .join(", ")}
                </strong>
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

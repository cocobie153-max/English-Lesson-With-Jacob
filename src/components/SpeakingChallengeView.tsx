import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square, RefreshCw, AlertCircle, Volume2 } from "lucide-react";
import { DAILY_SPEAKING_TOPICS } from "../data/examsAndMissionsData";
import type { MistakeCategory, SpeakingChallengeResult } from "../types";
import { generateAIContent, type GeneratedSpeakingItem } from "../utils/aiGenerate";
import { fetchAIWithResilience } from "../utils/aiClient";
import { getOfflineSpeakingAssessment } from "../data/offlineBank";
import { speakText } from "../utils/speech";
import { AIGeneratePanel } from "./AIGeneratePanel";
import { AvatarFace } from "./AvatarFace";

interface SpeakingChallengeViewProps {
  onComplete: (
    scoreOutOf10: number,
    mistakes: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => void;
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function SpeakingChallengeView({ onComplete }: SpeakingChallengeViewProps) {
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const [topicIdx, setTopicIdx] = useState(dayOfYear % DAILY_SPEAKING_TOPICS.length);
  const [aiTopics, setAiTopics] = useState<{ en: string; mz: string; hintMz: string }[]>([]);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const allTopics = [...aiTopics, ...DAILY_SPEAKING_TOPICS];
  const safeIdx = topicIdx % allTopics.length;
  const topic = allTopics[safeIdx];

  const handleGenerateTopics = async ({
    topic: userTopic,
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
      const data = await generateAIContent<{ items: GeneratedSpeakingItem[] }>({
        contentType: "speaking_practice",
        topic: userTopic || "Everyday 1-minute speaking topics for confidence",
        level,
        quantity,
        context: "Generate 1-minute speaking challenge topics. Put topic question in 'title', Mizo meaning in 'mz', and short idea hint in 'tipMz'.",
        previousItems: allTopics.map((t) => t.en),
      });
      const mapped = (data.items || []).map((it) => ({
        en: it.title || it.prompt,
        mz: it.mz,
        hintMz: it.tipMz || it.sampleScript,
      }));
      setAiTopics((prev) => (mode === "more" ? [...mapped, ...prev] : mapped));
      setTopicIdx(0);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate topics.");
    } finally {
      setGenLoading(false);
    }
  };

  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SpeakingChallengeResult | null>(null);
  const recRef = useRef<SpeechRecLike | null>(null);
  const startTimeRef = useRef<number>(0);

  const stopAndEvaluate = async (autoText?: string) => {
    setRunning(false);
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    recRef.current = null;
    const finalText = (autoText ?? `${transcript} ${interim}`).trim();
    setInterim("");
    if (finalText) {
      setTranscript(finalText);
      await evaluateTranscript(finalText);
    } else {
      setError("No spoken text recorded yet. Allow your mic and speak, or type below.");
    }
  };

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void stopAndEvaluate();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  });

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const handleStart = () => {
    setError(null);
    setResult(null);
    setTranscript("");
    setInterim("");
    setSecondsLeft(60);
    startTimeRef.current = Date.now();
    setRunning(true);

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setError("Your browser does not support live speech recognition. Speak for 1 minute and type your answer below.");
      return;
    }

    try {
      const rec = new SR();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        let finalChunk = "";
        let interimChunk = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) finalChunk += `${text} `;
          else interimChunk += text;
        }
        if (finalChunk) setTranscript((t) => `${t} ${finalChunk}`.trim());
        setInterim(interimChunk);
      };
      rec.onerror = () => {
        // Keep timer running; user can type if mic unavailable
      };
      rec.start();
      recRef.current = rec;
    } catch {
      setError("Could not open microphone. Please allow mic permission and try again.");
    }
  };

  const evaluateTranscript = async (textToEval: string) => {
    if (!textToEval.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const durationSeconds = Math.max(5, Math.min(60, Math.round((Date.now() - startTimeRef.current) / 1000) || 60));
      const parsed = await fetchAIWithResilience<SpeakingChallengeResult>({
        endpoint: "/api/speaking-challenge",
        body: {
          topic: topic.en,
          transcript: textToEval.trim(),
          durationSeconds,
        },
        cacheNamespace: "speaking_challenge",
        cacheKeyData: { topic: topic.en, transcript: textToEval.trim() },
        fallback: () => getOfflineSpeakingAssessment(topic.en, textToEval.trim()),
      });
      setResult(parsed);
      onComplete(
        parsed.overallScore,
        parsed.mistakes.map((m) => ({
          category: "grammar" as MistakeCategory,
          wrong: m.wrong,
          right: m.right,
          explainMz: m.mizoExplanation,
          source: "1-Min Challenge",
        }))
      );
    } catch {
      setError("Could not assess your answer right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <AIGeneratePanel
        title="AI Generate Speaking Topics"
        description="Get fresh 1-minute speaking topics on any subject or level"
        placeholder="e.g. Hobbies, technology, interview confidence, Mizoram culture..."
        suggestions={["Daily life", "Career goals", "Technology", "Opinions"]}
        quantityOptions={[3, 5, 8]}
        defaultQuantity={3}
        quantityLabel="Topics"
        loading={genLoading}
        error={genError}
        hasGenerated={aiTopics.length > 0}
        onGenerate={handleGenerateTopics}
        onClear={() => {
          setAiTopics([]);
          setTopicIdx(0);
        }}
      />

      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#1B5E4B] mb-1">
              One-Minute Speaking Challenge ({safeIdx + 1} / {allTopics.length})
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#14211D]">{topic.en}</h2>
            <p className="text-sm font-medium text-[#4E5D57] mt-0.5">{topic.mz}</p>
            <p className="text-xs text-[#6C7B75] mt-1">Hint: {topic.hintMz}</p>
          </div>
          <button
            type="button"
            disabled={running}
            onClick={() => {
              setTopicIdx((i) => (i + 1) % allTopics.length);
              setResult(null);
              setTranscript("");
              setInterim("");
              setSecondsLeft(60);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#EEF1EC] text-[#35443E] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Next Topic</span>
          </button>
        </div>

        {/* Listening AI Avatar + Timer */}
        <div className="rounded-3xl bg-[#11241E] p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
          <div className="w-36 h-36 rounded-2xl overflow-hidden shrink-0 border border-white/15">
            <AvatarFace
              role="friend"
              gender="female"
              expression={running ? "listening" : result ? "smile" : "greeting"}
              mouthOpen={0}
              isSpeaking={false}
              isUserSpeaking={running}
              compact
            />
          </div>

          <div className="flex-1 text-center sm:text-left space-y-3">
            <div>
              <p className="text-xs text-white/70">
                {running
                  ? "The AI Avatar is listening to you..."
                  : "Speak about this topic in English for 1 minute"}
              </p>
              <p className="text-5xl font-bold text-white font-display tabular-nums mt-1">
                00:{String(secondsLeft).padStart(2, "0")}
              </p>
            </div>

            {!running ? (
              <button
                type="button"
                onClick={handleStart}
                disabled={loading}
                className="min-h-[50px] px-6 rounded-2xl bg-[#1B5E4B] hover:bg-[#14493A] text-white font-semibold text-base inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Mic className="w-5 h-5" />
                <span>Start 1-Min Speaking</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void stopAndEvaluate()}
                className="min-h-[50px] px-6 rounded-2xl bg-[#B42318] hover:bg-[#912018] text-white font-semibold text-base inline-flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Stop &amp; Assess</span>
              </button>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="challenge-transcript" className="block text-xs font-medium text-[#4E5D57]">
            Your speech (live transcript — edit or type if needed):
          </label>
          <textarea
            id="challenge-transcript"
            rows={4}
            value={running ? `${transcript} ${interim}`.trim() : transcript}
            onChange={(e) => {
              if (!running) setTranscript(e.target.value);
            }}
            placeholder="Tap Start and begin speaking in English..."
            className="w-full p-3.5 rounded-2xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
          />
          {!running && transcript.trim() && !loading && (
            <button
              type="button"
              onClick={() => void evaluateTranscript(transcript)}
              className="min-h-[44px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold cursor-pointer"
            >
              Get AI Assessment
            </button>
          )}
        </div>

        {loading && (
          <div className="rounded-2xl bg-[#E8F2EE] p-4 flex items-center gap-2.5 text-sm font-medium text-[#14493A]">
            <Loader2 className="w-4.5 h-4.5 animate-spin" />
            <span>Checking your speaking response...</span>
          </div>
        )}

        {error && (
          <div className="rounded-2xl bg-[#FEE4E2] p-3.5 flex items-start gap-2 text-sm text-[#7A271A]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {result && (
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Overall", val: result.overallScore },
              { label: "Grammar", val: result.grammarScore },
              { label: "Fluency", val: result.fluencyScore },
              { label: "Vocabulary", val: result.vocabularyScore },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl bg-[#F6F7F5] p-3.5 text-center">
                <p className="text-xs text-[#6C7B75]">{s.label}</p>
                <p className="text-2xl font-bold text-[#1B5E4B] tabular-nums">{s.val}/10</p>
              </div>
            ))}
          </div>

          <p className="text-sm text-[#35443E] bg-[#E8F2EE] rounded-2xl p-4">
            {result.overallMizoFeedback}
          </p>

          <div className="rounded-2xl bg-[#F6F7F5] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#1B5E4B]">Sawi dan tha zawk:</p>
              <button
                type="button"
                onClick={() => speakText(result.correctedVersion, false)}
                className="min-h-[34px] px-3 rounded-lg bg-white border border-[#DFE4DE] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#1B5E4B]" />
                <span>Ngaithla</span>
              </button>
            </div>
            <p className="text-sm sm:text-base font-medium text-[#14211D] leading-relaxed">
              {result.correctedVersion}
            </p>
            <p className="text-xs text-[#4E5D57]">{result.correctedMizo}</p>
          </div>

          {result.mistakes.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-[#14211D]">Tihsual siamthatna:</p>
              {result.mistakes.map((m, i) => (
                <div key={i} className="rounded-xl bg-[#F6F7F5] p-3.5 border border-[#E6EBE5]">
                  <p className="text-xs text-[#B42318] line-through">{m.wrong}</p>
                  <p className="text-sm font-semibold text-[#1B5E4B]">{m.right}</p>
                  <p className="text-xs text-[#4E5D57] mt-0.5">{m.mizoExplanation}</p>
                </div>
              ))}
            </div>
          )}

          {result.betterWords.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-[#14211D]">Thu tha zawk (Better vocabulary):</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.betterWords.map((bw, i) => (
                  <div key={i} className="rounded-xl bg-[#E8F2EE] p-3">
                    <p className="text-sm font-semibold text-[#14211D]">
                      {bw.basic} → <span className="text-[#1B5E4B]">{bw.better}</span>
                    </p>
                    <p className="text-xs text-[#2D5A4C]">{bw.mizo}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

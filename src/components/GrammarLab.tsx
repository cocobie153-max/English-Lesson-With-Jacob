import { useState } from "react";
import { CheckCircle2, XCircle, Loader2, ArrowRight, RotateCcw } from "lucide-react";
import { PARTS_OF_SPEECH, SVO_PRACTICE_ITEMS } from "../data/grammarFoundation";
import type { ColorToken, GrammarQuizQuestion, PartOfSpeechId, SvoPracticeItem, TokenRole, WritingCorrectionResponse } from "../types";
import { generateAIContent } from "../utils/aiGenerate";
import { fetchAIWithResilience } from "../utils/aiClient";
import { getOfflineWritingCheck } from "../data/offlineBank";
import { AIGeneratePanel } from "./AIGeneratePanel";
import { AudioButtons } from "./AudioButtons";

export const TOKEN_COLOR_MAP: Record<TokenRole, { box: string; label: string }> = {
  S: { box: "bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]", label: "S · Subject" },
  V: { box: "bg-[#FEF2F2] border-[#FCA5A5] text-[#DC2626]", label: "V · Verb" },
  O: { box: "bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]", label: "O · Object" },
  Adj: { box: "bg-[#FFFBEB] border-[#FCD34D] text-[#B45309]", label: "Adjective" },
  Place: { box: "bg-[#F5F3FF] border-[#C4B5FD] text-[#6D28D9]", label: "Place" },
  Time: { box: "bg-[#F0FDFA] border-[#5EEAD4] text-[#0F766E]", label: "Time" },
  Noun: { box: "bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]", label: "Noun" },
  Pronoun: { box: "bg-[#F5F3FF] border-[#C4B5FD] text-[#6D28D9]", label: "Pronoun" },
  Verb: { box: "bg-[#FEF2F2] border-[#FCA5A5] text-[#DC2626]", label: "Verb" },
  Adjective: { box: "bg-[#FFFBEB] border-[#FCD34D] text-[#B45309]", label: "Adjective" },
  Adverb: { box: "bg-[#F0FDFA] border-[#5EEAD4] text-[#0F766E]", label: "Adverb" },
  Preposition: { box: "bg-[#FDF2F8] border-[#F9A8D4] text-[#BE185D]", label: "Preposition" },
  Conjunction: { box: "bg-[#F0F9FF] border-[#7DD3FC] text-[#0369A1]", label: "Conjunction" },
  Interjection: { box: "bg-[#FFF7ED] border-[#FDBA74] text-[#9A3412]", label: "Interjection" },
  Other: { box: "bg-[#F6F7F5] border-[#DFE4DE] text-[#4E5D57]", label: "" },
};

export function ColorTokenRow({ tokens, mz }: { tokens: ColorToken[]; mz: string }) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-2">
        {tokens.map((t, i) => {
          const style = TOKEN_COLOR_MAP[t.role];
          return (
            <div
              key={`${t.text}-${i}`}
              className={`rounded-xl border px-3 py-2 text-center ${style.box}`}
            >
              <p className="text-base sm:text-lg font-bold leading-tight">{t.text}</p>
              {style.label && (
                <p className="text-[11px] font-medium opacity-85 mt-0.5">{style.label}</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-sm text-[#4E5D57]">{mz}</p>
    </div>
  );
}

export function SvoLabView() {
  const [idx, setIdx] = useState(0);
  const [activeRole, setActiveRole] = useState<"S" | "V" | "O">("S");
  const [answers, setAnswers] = useState<Record<number, "S" | "V" | "O">>({});
  const [checked, setChecked] = useState(false);

  // Own sentence builder
  const [subj, setSubj] = useState("I");
  const [verb, setVerb] = useState("study");
  const [obj, setObj] = useState("English");
  const [place, setPlace] = useState("in college");
  const [time, setTime] = useState("every day");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<WritingCorrectionResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [aiSvoItems, setAiSvoItems] = useState<SvoPracticeItem[]>([]);
  const [svoGenLoading, setSvoGenLoading] = useState(false);
  const [svoGenError, setSvoGenError] = useState<string | null>(null);

  const allItems = [...aiSvoItems, ...SVO_PRACTICE_ITEMS];
  const safeIdx = idx % allItems.length;
  const item = allItems[safeIdx];
  const builtText = [subj, verb, obj, place, time].filter((s) => s.trim()).join(" ").trim() + ".";

  const handleGenerateSvo = async ({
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
    setSvoGenLoading(true);
    setSvoGenError(null);
    try {
      const data = await generateAIContent<{
        items: {
          pattern: SvoPracticeItem["pattern"];
          mz: string;
          tokens: SvoPracticeItem["tokens"];
        }[];
      }>({
        contentType: "svo_sentences",
        topic: topic || "Everyday college and family sentences",
        level,
        quantity,
        previousItems: allItems.map((it) => it.tokens.map((t) => t.text).join(" ")),
      });
      const stamped: SvoPracticeItem[] = (data.items || []).map((it, i) => ({
        id: `ai-svo-${Date.now()}-${i}`,
        pattern: it.pattern,
        mz: it.mz,
        tokens: it.tokens,
      }));
      setAiSvoItems((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
      setIdx(0);
      setAnswers({});
      setChecked(false);
    } catch (err) {
      setSvoGenError(err instanceof Error ? err.message : "Could not generate sentences.");
    } finally {
      setSvoGenLoading(false);
    }
  };

  const handleTapToken = (tokenIdx: number) => {
    if (checked) return;
    setAnswers((prev) => ({ ...prev, [tokenIdx]: activeRole }));
  };

  const handleNext = () => {
    setIdx((i) => (i + 1) % allItems.length);
    setAnswers({});
    setChecked(false);
    setActiveRole("S");
  };

  const handleCheckBuilt = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const data = await fetchAIWithResilience<WritingCorrectionResponse>({
        endpoint: "/api/correct-writing",
        body: { text: builtText, pattern: "S + V + O + Place + Time" },
        cacheNamespace: "correct_writing",
        fallback: () => getOfflineWritingCheck(builtText),
      });
      setAiResult(data);
    } catch {
      setAiError("Could not check sentence right now. Please try again.");
    } finally {
      setAiLoading(false);
    }
  };

  const targetCount = item.tokens.filter(
    (t) => t.role === "S" || t.role === "V" || t.role === "O"
  ).length;
  const correctCount = item.tokens.reduce((acc, t, i) => {
    if ((t.role === "S" || t.role === "V" || t.role === "O") && answers[i] === t.role) {
      return acc + 1;
    }
    return acc;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Legend Card */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#14211D]">
            S + V + O Sentence Structure
          </h2>
          <p className="text-sm text-[#4E5D57] mt-1">
            Mizo tawngah chuan Verb a tawpah a awm (&ldquo;Jacob chuan buh a ei&rdquo;). English-ah erawh Verb a laiah a awm (&ldquo;Jacob eats rice&rdquo;).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-[#93C5FD] bg-[#EFF6FF] p-4">
            <p className="text-base font-bold text-[#1D4ED8]">S = Subject (Pawl / Blue)</p>
            <p className="text-xs text-[#1E3A8A] mt-1">Tu nge / eng nge (a ti tu)</p>
          </div>
          <div className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] p-4">
            <p className="text-base font-bold text-[#DC2626]">V = Verb (Sen / Red)</p>
            <p className="text-xs text-[#7F1D1D] mt-1">Thil tih (action / am-is-are)</p>
          </div>
          <div className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-4">
            <p className="text-base font-bold text-[#15803D]">O = Object (Hring / Green)</p>
            <p className="text-xs text-[#14532D] mt-1">Eng nge a tih / tu nge a tih</p>
          </div>
        </div>

        <div className="pt-3 border-t border-[#EEF1EC] space-y-4">
          <div>
            <p className="text-xs font-semibold text-[#6C7B75] mb-2">
              1. S + V + O (Thil tih pangngai)
            </p>
            <ColorTokenRow tokens={SVO_PRACTICE_ITEMS[0].tokens} mz={SVO_PRACTICE_ITEMS[0].mz} />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#6C7B75] mb-2">
              2. S + V + O + Place + Time (Hmun leh hun belhna)
            </p>
            <ColorTokenRow tokens={SVO_PRACTICE_ITEMS[3].tokens} mz={SVO_PRACTICE_ITEMS[3].mz} />
          </div>
        </div>
      </section>

      {/* AI Generate More S+V+O Sentences */}
      <AIGeneratePanel
        title="AI Generate S + V + O Sentences"
        description="Get fresh color-coded sentences on any topic or level"
        placeholder="e.g. Sports, cooking, travel, office work..."
        suggestions={["Daily routine", "College life", "Market shopping", "Sports"]}
        quantityOptions={[3, 5, 8]}
        defaultQuantity={5}
        loading={svoGenLoading}
        error={svoGenError}
        hasGenerated={aiSvoItems.length > 0}
        onGenerate={handleGenerateSvo}
        onClear={() => {
          setAiSvoItems([]);
          setIdx(0);
          setAnswers({});
          setChecked(false);
        }}
      />

      {/* Tap and Identify Game */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-semibold text-[#14211D]">
              Tap &amp; Identify S, V, O ({safeIdx + 1} / {allItems.length})
            </h3>
            <p className="text-xs text-[#4E5D57]">
              Pattern: {item.pattern} · Sentence {safeIdx + 1} / {allItems.length}
            </p>
          </div>
          <AudioButtons text={item.tokens.map((t) => t.text).join(" ")} compact />
        </div>

        <p className="text-sm font-medium text-[#1B5E4B]">Mizo: {item.mz}</p>

        {/* Choose role brush */}
        <div className="flex flex-wrap gap-2">
          {(["S", "V", "O"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setActiveRole(r)}
              className={`min-h-[42px] px-4 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                activeRole === r
                  ? r === "S"
                    ? "bg-[#1D4ED8] border-[#1D4ED8] text-white"
                    : r === "V"
                    ? "bg-[#DC2626] border-[#DC2626] text-white"
                    : "bg-[#15803D] border-[#15803D] text-white"
                  : TOKEN_COLOR_MAP[r].box
              }`}
            >
              {TOKEN_COLOR_MAP[r].label}
            </button>
          ))}
        </div>

        {/* Tappable words */}
        <div className="flex flex-wrap gap-2.5 pt-2">
          {item.tokens.map((t, i) => {
            const picked = answers[i];
            const isCorrect = checked && picked === t.role;
            const style = picked
              ? TOKEN_COLOR_MAP[picked].box
              : "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D] hover:bg-[#EEF1EC]";
            return (
              <button
                key={`${item.id}-${i}`}
                type="button"
                onClick={() => handleTapToken(i)}
                className={`min-h-[54px] px-4 py-2 rounded-2xl border-2 text-left transition cursor-pointer ${style}`}
              >
                <span className="block text-lg font-bold">{t.text}</span>
                <span className="block text-[11px] font-medium">
                  {checked
                    ? t.role === "S" || t.role === "V" || t.role === "O"
                      ? `${isCorrect ? "✓ " : "✕ "}${t.role}`
                      : t.role
                    : picked
                    ? picked
                    : "tap"}
                </span>
              </button>
            );
          })}
        </div>

        {checked && (
          <div className="rounded-2xl bg-[#F6F7F5] p-4 text-sm text-[#35443E]">
            <p className="font-semibold text-[#14211D]">
              Score: {correctCount} / {targetCount}
            </p>
            <p className="mt-1">
              {correctCount === targetCount
                ? "Tha lutuk! S, V leh O i hre chiang hle mai!"
                : "En rawh: a chungah a dik tak (S = Blue, V = Red, O = Green) a lang e."}
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          {!checked ? (
            <button
              type="button"
              onClick={() => setChecked(true)}
              className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] cursor-pointer"
            >
              Check rawh
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Sentence dawtleh</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setAnswers({});
              setChecked(false);
            }}
            className="min-h-[46px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Ti nawn</span>
          </button>
        </div>
      </section>

      {/* Make My Own S + V + O Sentence */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-4">
        <h3 className="text-lg font-semibold text-[#14211D]">
          Mahni S + V + O Sentence siam rawh
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <label className="block">
            <span className="text-xs font-bold text-[#1D4ED8] mb-1 block">S (Subject)</span>
            <input
              type="text"
              value={subj}
              onChange={(e) => setSubj(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] text-sm font-semibold text-[#14211D]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-[#DC2626] mb-1 block">V (Verb)</span>
            <input
              type="text"
              value={verb}
              onChange={(e) => setVerb(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-sm font-semibold text-[#14211D]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-[#15803D] mb-1 block">O (Object)</span>
            <input
              type="text"
              value={obj}
              onChange={(e) => setObj(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#86EFAC] bg-[#F0FDF4] text-sm font-semibold text-[#14211D]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-[#6D28D9] mb-1 block">Place (optional)</span>
            <input
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] text-sm text-[#14211D]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-[#0F766E] mb-1 block">Time (optional)</span>
            <input
              type="text"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full min-h-[46px] px-3 rounded-xl border border-[#5EEAD4] bg-[#F0FDFA] text-sm text-[#14211D]"
            />
          </label>
        </div>

        <div className="rounded-2xl bg-[#F6F7F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-lg font-bold text-[#14211D]">{builtText}</p>
          <div className="flex flex-wrap gap-2">
            <AudioButtons text={builtText} compact />
            <button
              type="button"
              onClick={handleCheckBuilt}
              disabled={aiLoading}
              className="min-h-[40px] px-4 rounded-xl bg-[#1B5E4B] text-white text-xs font-semibold hover:bg-[#14493A] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {aiLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>AI Check</span>
            </button>
          </div>
        </div>

        {aiError && <p className="text-sm text-[#B42318]">{aiError}</p>}
        {aiResult && (
          <div className="rounded-2xl bg-[#E8F2EE] p-4 text-sm space-y-1">
            <p className="font-bold text-[#14493A]">{aiResult.corrected}</p>
            <p className="text-[#2D5A4C]">Mizo: {aiResult.mizoTranslation}</p>
            <p className="text-[#35443E]">{aiResult.overallMizoFeedback}</p>
          </div>
        )}
      </section>
    </div>
  );
}

export function PartsOfSpeechView() {
  const [selected, setSelected] = useState<PartOfSpeechId>("Noun");
  const [tapped, setTapped] = useState<number[]>([]);
  const [identifyChecked, setIdentifyChecked] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [aiPosByType, setAiPosByType] = useState<
    Record<string, { examples: { word: string; en: string; mz: string }[]; quiz: GrammarQuizQuestion[] }>
  >({});
  const [posGenLoading, setPosGenLoading] = useState(false);
  const [posGenError, setPosGenError] = useState<string | null>(null);

  const mod = PARTS_OF_SPEECH.find((p) => p.id === selected) || PARTS_OF_SPEECH[0];
  const extraPos = aiPosByType[mod.id];
  const allExamples = extraPos ? [...extraPos.examples, ...mod.examples] : mod.examples;
  const allQuiz = extraPos ? [...extraPos.quiz, ...mod.quiz] : mod.quiz;

  const handleSelect = (id: PartOfSpeechId) => {
    setSelected(id);
    setTapped([]);
    setIdentifyChecked(false);
    setQuizAnswers({});
    setPosGenError(null);
  };

  const handleGeneratePos = async ({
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
    setPosGenLoading(true);
    setPosGenError(null);
    try {
      const data = await generateAIContent<{
        examples: { word: string; en: string; mz: string }[];
        quiz: GrammarQuizQuestion[];
      }>({
        contentType: "pos_exercises",
        topic: `${mod.id}${topic ? ` — ${topic}` : ""}`,
        level,
        quantity,
        previousItems: allExamples.map((e) => e.en),
      });
      setAiPosByType((prev) => {
        const cur = prev[mod.id];
        if (mode === "more" && cur) {
          return {
            ...prev,
            [mod.id]: {
              examples: [...(data.examples || []), ...cur.examples],
              quiz: [...(data.quiz || []), ...cur.quiz],
            },
          };
        }
        return {
          ...prev,
          [mod.id]: {
            examples: data.examples || [],
            quiz: data.quiz || [],
          },
        };
      });
      setQuizAnswers({});
    } catch (err) {
      setPosGenError(err instanceof Error ? err.message : "Could not generate exercises.");
    } finally {
      setPosGenLoading(false);
    }
  };

  const toggleWord = (i: number) => {
    if (identifyChecked) return;
    setTapped((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));
  };

  return (
    <div className="space-y-5">
      {/* Selector strip for all 8 Parts of Speech */}
      <div className="flex flex-wrap gap-2">
        {PARTS_OF_SPEECH.map((p) => {
          const active = p.id === selected;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelect(p.id)}
              className={`min-h-[42px] px-4 rounded-xl border text-sm font-semibold transition cursor-pointer ${
                active ? "bg-[#1B5E4B] border-[#1B5E4B] text-white" : p.colorClass
              }`}
            >
              {p.id}
            </button>
          );
        })}
      </div>

      {/* Main Module Card */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-[#14211D]">{mod.id}</h2>
          <p className="text-base font-semibold text-[#1B5E4B] mt-0.5">{mod.mizoName}</p>
          <p className="text-sm sm:text-base text-[#35443E] mt-2 leading-relaxed">
            {mod.meaningMz}
          </p>
        </div>

        <div className="rounded-2xl bg-[#F6F7F5] p-4">
          <p className="text-xs font-semibold text-[#6C7B75] mb-2.5">
            Color-coded sentence:
          </p>
          <ColorTokenRow tokens={mod.colorSentence} mz={mod.colorSentenceMz} />
        </div>

        <AIGeneratePanel
          title={`AI Generate ${mod.id} Examples & Quiz`}
          description="Add fresh examples and quiz questions for this part of speech"
          placeholder={`e.g. ${mod.id}s about school, travel, or interviews...`}
          quantityOptions={[3, 5, 8]}
          defaultQuantity={5}
          loading={posGenLoading}
          error={posGenError}
          hasGenerated={Boolean(extraPos && extraPos.examples.length > 0)}
          onGenerate={handleGeneratePos}
          onClear={() =>
            setAiPosByType((prev) => {
              const copy = { ...prev };
              delete copy[mod.id];
              return copy;
            })
          }
        />

        {/* Examples */}
        <div>
          <h3 className="text-base font-semibold text-[#14211D] mb-3">
            Examples ({allExamples.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {allExamples.map((ex, i) => (
              <div
                key={ex.en}
                className="rounded-xl bg-[#F6F7F5] p-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">
                    {i + 1}. {ex.en}
                  </p>
                  <p className="text-xs text-[#4E5D57] mt-0.5">{ex.mz}</p>
                </div>
                <AudioButtons text={ex.en} compact label="" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Identify in a Sentence */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-4">
        <div>
          <h3 className="text-lg font-semibold text-[#14211D]">
            Sentence chhunga <span className="text-[#1B5E4B]">{mod.id}</span> zawng chhuak rawh
          </h3>
          <p className="text-sm text-[#4E5D57] mt-0.5">{mod.identifySentence.mz}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {mod.identifySentence.words.map((w, i) => {
            const isTarget = mod.identifySentence.targetIndexes.includes(i);
            const isPicked = tapped.includes(i);
            let cls = "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D]";
            if (identifyChecked) {
              if (isTarget) cls = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
              else if (isPicked && !isTarget) cls = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
            } else if (isPicked) {
              cls = "bg-[#1B5E4B] border-[#1B5E4B] text-white";
            }
            return (
              <button
                key={`${w}-${i}`}
                type="button"
                onClick={() => toggleWord(i)}
                className={`min-h-[48px] px-4 rounded-xl border-2 text-base font-semibold transition cursor-pointer ${cls}`}
              >
                {w}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setIdentifyChecked(true)}
            className="min-h-[44px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold cursor-pointer"
          >
            Check rawh
          </button>
          <button
            type="button"
            onClick={() => {
              setTapped([]);
              setIdentifyChecked(false);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium cursor-pointer"
          >
            Reset
          </button>
        </div>
      </section>

      {/* Quiz */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-4">
        <h3 className="text-lg font-semibold text-[#14211D]">
          {mod.id} Quiz ({allQuiz.length} Questions)
        </h3>
        <div className="space-y-4">
          {allQuiz.map((q, qi) => {
            const picked = quizAnswers[qi];
            return (
              <div key={`${q.q}-${qi}`} className="rounded-2xl bg-[#F6F7F5] p-4 space-y-2.5">
                <p className="text-base font-semibold text-[#14211D]">
                  {qi + 1}. {q.q}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => {
                    const chosen = picked === oi;
                    const right = oi === q.answer;
                    let cls = "bg-white border-[#DFE4DE] text-[#14211D] hover:bg-[#E8F2EE]";
                    if (picked !== undefined) {
                      if (right) cls = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
                      else if (chosen) cls = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={picked !== undefined}
                        onClick={() => setQuizAnswers((p) => ({ ...p, [qi]: oi }))}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-left text-sm font-medium flex items-center justify-between cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        <span>{opt}</span>
                        {picked !== undefined && right && <CheckCircle2 className="w-4 h-4 text-[#1B5E4B]" />}
                        {picked !== undefined && chosen && !right && <XCircle className="w-4 h-4 text-[#B42318]" />}
                      </button>
                    );
                  })}
                </div>
                {picked !== undefined && (
                  <p className="text-xs text-[#35443E]">{q.explainMz}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

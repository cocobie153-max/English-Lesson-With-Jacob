import { useState } from "react";
import { Search, CheckCircle2, CalendarClock, Loader2, Lock } from "lucide-react";
import { ALL_DICTIONARY, DAILY_WORDS } from "../data/wordsData";
import type { DailyWord, DictionaryEntry, UserProgress } from "../types";
import { generateAIContent } from "../utils/aiGenerate";
import { fetchAIWithResilience } from "../utils/aiClient";
import { getOfflineDictionaryFallback } from "../data/offlineBank";
import { AIGeneratePanel } from "./AIGeneratePanel";
import { AudioButtons } from "./AudioButtons";
import { CameraTranslateView } from "./CameraTranslateView";
import { EssentialWordsView } from "./EssentialWordsView";
import { VoicePracticeBox } from "./VoicePracticeBox";

interface WordsViewProps {
  progress: UserProgress;
  isUnlocked: boolean;
  onRequireUnlock: () => void;
  initialSubTab?: string;
  onScheduleWord: (wordId: string, intervalDays: number) => void;
  onToggleEssentialWord: (word: string) => void;
}

export function WordsView({
  progress,
  isUnlocked,
  onRequireUnlock,
  initialSubTab,
  onScheduleWord,
  onToggleEssentialWord,
}: WordsViewProps) {
  const [tab, setTab] = useState<"today" | "review" | "essential" | "camera" | "all" | "dictionary">(
    isUnlocked &&
      (initialSubTab === "dictionary" ||
        initialSubTab === "review" ||
        initialSubTab === "all" ||
        initialSubTab === "essential" ||
        initialSubTab === "camera")
      ? initialSubTab
      : "today"
  );

  const learnedCount = Object.values(progress.wordReviews).filter((w) => w.learned).length;
  const recommendedDay = isUnlocked ? Math.min(12, Math.floor(learnedCount / 5) + 1) : 1;
  const [selectedDay, setSelectedDay] = useState(recommendedDay);

  // Dictionary state
  const [query, setQuery] = useState("");
  const [aiResult, setAiResult] = useState<DictionaryEntry | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // AI Vocabulary generator state
  const [aiWords, setAiWords] = useState<DailyWord[]>([]);
  const [vocabGenLoading, setVocabGenLoading] = useState(false);
  const [vocabGenError, setVocabGenError] = useState<string | null>(null);

  const handleGenerateVocab = async ({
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
    setVocabGenLoading(true);
    setVocabGenError(null);
    try {
      const data = await generateAIContent<{
        items: {
          word: string;
          pronunciation: string;
          partOfSpeech: string;
          mizo: string;
          exampleEn: string;
          exampleMz: string;
        }[];
      }>({
        contentType: "vocabulary",
        topic: topic || "Useful everyday English words",
        level,
        quantity,
        previousItems: [
          ...aiWords.map((w) => w.word),
          ...DAILY_WORDS.slice(0, 15).map((w) => w.word),
        ],
      });
      const stamped: DailyWord[] = (data.items || []).map((w, i) => ({
        ...w,
        id: `ai-word-${Date.now()}-${i}`,
        day: 0,
      }));
      setAiWords((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
    } catch (err) {
      setVocabGenError(err instanceof Error ? err.message : "Could not generate words.");
    } finally {
      setVocabGenLoading(false);
    }
  };

  const dueWords = DAILY_WORDS.filter((w) => {
    const rev = progress.wordReviews[w.id];
    return rev && rev.learned && rev.nextReviewAt <= Date.now();
  });

  const dayWords = DAILY_WORDS.filter((w) => w.day === selectedDay);

  const cleanQuery = query.trim().toLowerCase();
  const dictMatches = cleanQuery
    ? ALL_DICTIONARY.filter(
        (d) =>
          d.word.toLowerCase().includes(cleanQuery) ||
          d.mizo.toLowerCase().includes(cleanQuery)
      )
    : ALL_DICTIONARY.slice(0, 20);

  const handleAiLookup = async () => {
    if (!query.trim()) return;
    setAiLoading(true);
    setAiError(null);
    setAiResult(null);
    try {
      const data = await fetchAIWithResilience<DictionaryEntry>({
        endpoint: "/api/dictionary-lookup",
        body: { query: query.trim() },
        cacheNamespace: "dict_lookup",
        ttlMs: 1000 * 60 * 60 * 24 * 30,
        fallback: () => getOfflineDictionaryFallback(query.trim()),
      });
      setAiResult(data);
    } catch {
      setAiError("Word not found in offline list yet. Try again when online.");
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-5 animate-soft-enter">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
            Daily Words &amp; Dictionary
          </h1>
          <p className="text-sm sm:text-base text-[#4E5D57] mt-1">
            Learn 5 new words daily · Listen, speak aloud, and schedule review after 1, 3, or 7 days.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#1B5E4B] tabular-nums whitespace-nowrap">
          Learned: {learnedCount} / {DAILY_WORDS.length}
        </p>
      </header>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setTab("today")}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
            tab === "today" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          Daily 5 (Day {selectedDay})
        </button>
        <button
          type="button"
          onClick={() => (isUnlocked ? setTab("review") : onRequireUnlock())}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums inline-flex items-center gap-1.5 ${
            tab === "review" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#6C7B75]" />}
          <span>Review ({dueWords.length})</span>
        </button>
        <button
          type="button"
          onClick={() => (isUnlocked ? setTab("essential") : onRequireUnlock())}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
            tab === "essential" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#6C7B75]" />}
          <span>1000 Words</span>
        </button>
        <button
          type="button"
          onClick={() => (isUnlocked ? setTab("camera") : onRequireUnlock())}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
            tab === "camera" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#6C7B75]" />}
          <span>Camera Translate</span>
        </button>
        <button
          type="button"
          onClick={() => (isUnlocked ? setTab("all") : onRequireUnlock())}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
            tab === "all" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#6C7B75]" />}
          <span>All (60)</span>
        </button>
        <button
          type="button"
          onClick={() => (isUnlocked ? setTab("dictionary") : onRequireUnlock())}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
            tab === "dictionary" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          {!isUnlocked && <Lock className="w-3.5 h-3.5 text-[#6C7B75]" />}
          <span>Dictionary</span>
        </button>
      </div>

      {tab === "essential" && (
        <EssentialWordsView
          learnedWords={progress.essential1000Learned}
          onToggleWord={onToggleEssentialWord}
        />
      )}
      {tab === "camera" && <CameraTranslateView />}

      {tab === "today" && (
        <div className="space-y-4">
          {isUnlocked ? (
            <AIGeneratePanel
              title="AI Generate Vocabulary"
              description="Generate fresh English words with Mizo meaning, pronunciation & examples"
              placeholder="e.g. Office work, hospital, cooking, job interview, feelings..."
              suggestions={["Job Interview", "College Life", "Hospital / Health", "Travel"]}
              quantityOptions={[3, 5, 8, 10]}
              defaultQuantity={5}
              quantityLabel="Words"
              loading={vocabGenLoading}
              error={vocabGenError}
              hasGenerated={aiWords.length > 0}
              onGenerate={handleGenerateVocab}
              onClear={() => setAiWords([])}
            />
          ) : (
            <button
              type="button"
              onClick={onRequireUnlock}
              className="w-full rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] px-4 py-3 text-left flex items-center justify-between gap-3 cursor-pointer hover:border-[#1B5E4B] transition"
            >
              <span className="text-sm font-semibold text-[#14493A] inline-flex items-center gap-2">
                <Lock className="w-4 h-4 shrink-0" />
                <span>Free preview: First 5 Daily Words (Day 1). Unlock all 1000+ words for ₹50.</span>
              </span>
              <span className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#1B5E4B] text-white whitespace-nowrap shrink-0">
                Unlock
              </span>
            </button>
          )}

          {aiWords.length > 0 && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#1B5E4B] uppercase tracking-wide">
                AI Generated Words ({aiWords.length})
              </p>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {aiWords.map((w) => (
                  <WordCard
                    key={w.id}
                    item={w}
                    reviewState={progress.wordReviews[w.id]}
                    onSchedule={(days) => onScheduleWord(w.id, days)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Day selector */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((d) => {
              const active = selectedDay === d;
              const lockedDay = !isUnlocked && d > 1;
              const doneInDay = DAILY_WORDS.filter(
                (w) => w.day === d && progress.wordReviews[w.id]?.learned
              ).length;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => (lockedDay ? onRequireUnlock() : setSelectedDay(d))}
                  className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums border inline-flex items-center gap-1 ${
                    active
                      ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                      : lockedDay
                      ? "bg-[#F6F7F5] border-[#DFE4DE] text-[#7A8882]"
                      : "bg-white border-[#DFE4DE] text-[#35443E] hover:bg-[#E8F2EE]"
                  }`}
                >
                  {lockedDay && <Lock className="w-3 h-3" />}
                  <span>Day {d} {doneInDay === 5 ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {dayWords.map((w) => (
              <WordCard
                key={w.id}
                item={w}
                reviewState={progress.wordReviews[w.id]}
                onSchedule={(days) => onScheduleWord(w.id, days)}
              />
            ))}
          </div>
        </div>
      )}

      {tab === "review" && (
        <div className="space-y-4">
          {dueWords.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#DFE4DE] p-8 text-center">
              <CalendarClock className="w-8 h-8 text-[#1B5E4B] mx-auto mb-3" />
              <h2 className="text-lg font-semibold text-[#14211D]">
                No words due for review right now!
              </h2>
              <p className="text-sm text-[#4E5D57] mt-1 max-w-md mx-auto">
                Learn daily words and choose &ldquo;Tomorrow&rdquo;, &ldquo;In 3 days&rdquo;, or &ldquo;In 1 week&rdquo;. They will appear here when due.
              </p>
              <button
                type="button"
                onClick={() => setTab("today")}
                className="mt-5 min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-medium cursor-pointer hover:bg-[#14493A]"
              >
                Open Day {selectedDay}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dueWords.map((w) => (
                <WordCard
                  key={w.id}
                  item={w}
                  reviewState={progress.wordReviews[w.id]}
                  onSchedule={(days) => onScheduleWord(w.id, days)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "all" && (
        <div className="rounded-3xl bg-white border border-[#DFE4DE] divide-y divide-[#EEF1EC] overflow-hidden">
          {DAILY_WORDS.map((w) => {
            const rev = progress.wordReviews[w.id];
            return (
              <div
                key={w.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-lg font-bold text-[#14211D]">{w.word}</span>
                    <span className="text-xs text-[#6C7B75]">{w.pronunciation}</span>
                    <span className="text-xs text-[#6C7B75]">· Day {w.day}</span>
                    {rev?.learned && (
                      <span className="text-xs font-semibold text-[#1B5E4B] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Thiam
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium text-[#1B5E4B] mt-0.5">Meaning: {w.mizo}</p>
                  <p className="text-sm text-[#4E5D57] mt-1">{w.exampleEn}</p>
                </div>
                <AudioButtons text={`${w.word}. ${w.exampleEn}`} compact label="Listen" />
              </div>
            );
          })}
        </div>
      )}

      {tab === "dictionary" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6">
            <label htmlFor="dict-search" className="block text-sm font-semibold text-[#14211D] mb-2">
              Search English or Mizo word
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4.5 h-4.5 text-[#6C7B75] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="dict-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && dictMatches.length === 0) {
                      handleAiLookup();
                    }
                  }}
                  placeholder="Example: suitable, lawm, confident..."
                  className="w-full min-h-[50px] pl-10 pr-4 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-base text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
                />
              </div>
              <button
                type="button"
                onClick={handleAiLookup}
                disabled={aiLoading || !query.trim()}
                className="min-h-[50px] px-5 rounded-xl bg-[#1B5E4B] text-white font-medium text-sm hover:bg-[#14493A] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>AI Lookup</span>
              </button>
            </div>
            <p className="text-xs text-[#6C7B75] mt-2">
              105 words work offline. Tap &ldquo;AI Lookup&rdquo; to define any other English or Mizo word.
            </p>
          </div>

          {aiError && (
            <div className="rounded-2xl bg-[#FEE4E2] border border-[#FECDCA] p-4 text-sm text-[#7A271A]">
              {aiError}
            </div>
          )}

          {aiResult && (
            <div className="rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 sm:p-6">
              <p className="text-xs font-medium text-[#14493A] mb-1">AI Dictionary chhanna</p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-2xl font-bold text-[#14211D]">{aiResult.word}</h3>
                  <p className="text-xs text-[#35443E]">
                    {aiResult.pronunciation} · {aiResult.partOfSpeech}
                  </p>
                </div>
                <AudioButtons text={aiResult.word} compact />
              </div>
              <p className="mt-3 text-base font-semibold text-[#1B5E4B]">
                A awmzia: {aiResult.mizo}
              </p>
              <p className="mt-2 text-sm font-medium text-[#14211D]">{aiResult.exampleEn}</p>
              <p className="text-sm text-[#35443E]">{aiResult.exampleMz}</p>
            </div>
          )}

          <div className="rounded-3xl bg-white border border-[#DFE4DE] divide-y divide-[#EEF1EC] overflow-hidden">
            {dictMatches.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm text-[#4E5D57]">
                  &ldquo;{query}&rdquo; chu offline list-ah a awm rih lo. Chunglam &ldquo;AI-in zawng&rdquo; button kha hmet rawh!
                </p>
              </div>
            ) : (
              dictMatches.map((d) => (
                <div
                  key={`${d.word}-${d.mizo}`}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-lg font-bold text-[#14211D]">{d.word}</span>
                      <span className="text-xs text-[#6C7B75]">{d.pronunciation}</span>
                      <span className="text-xs text-[#6C7B75]">· {d.partOfSpeech}</span>
                    </div>
                    <p className="text-sm font-semibold text-[#1B5E4B] mt-0.5">{d.mizo}</p>
                    <p className="text-sm text-[#35443E] mt-1">{d.exampleEn}</p>
                    <p className="text-xs text-[#6C7B75]">{d.exampleMz}</p>
                  </div>
                  <AudioButtons text={d.word} compact />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface WordCardProps {
  item: DailyWord;
  reviewState?: UserProgress["wordReviews"][string];
  onSchedule: (days: number) => void;
}

function WordCard({ item, reviewState, onSchedule }: WordCardProps) {
  return (
    <article className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#6C7B75] mb-1">
              Day {item.day} · {item.partOfSpeech} · {item.pronunciation}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
              {item.word}
            </h2>
          </div>
          {reviewState?.learned && (
            <span className="text-xs font-semibold text-[#1B5E4B] inline-flex items-center gap-1 shrink-0 pt-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>Learned</span>
            </span>
          )}
        </div>

        <p className="mt-2 text-base font-semibold text-[#1B5E4B]">
          Meaning: {item.mizo}
        </p>

        <div className="mt-4 rounded-2xl bg-[#F6F7F5] p-4">
          <p className="text-xs font-medium text-[#6C7B75] mb-1">Sentence:</p>
          <p className="text-base font-medium text-[#14211D]">{item.exampleEn}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <AudioButtons text={item.word} compact label="Word" />
          <AudioButtons text={item.exampleEn} compact label="Sentence" />
        </div>

        <VoicePracticeBox targetText={item.exampleEn} />
      </div>

      {/* Spaced repetition buttons */}
      <div className="mt-4 pt-4 border-t border-[#E6EBE5]">
        <p className="text-xs font-medium text-[#4E5D57] mb-2">
          Review again:
        </p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { days: 1, label: "Tomorrow" },
            { days: 3, label: "In 3 days" },
            { days: 7, label: "In 1 week" },
          ].map((btn) => {
            const picked =
              reviewState?.learned && reviewState.intervalDays === btn.days;
            return (
              <button
                key={btn.days}
                type="button"
                onClick={() => onSchedule(btn.days)}
                className={`min-h-[42px] px-2 rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer whitespace-nowrap border ${
                  picked
                    ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                    : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E] hover:bg-[#E8F2EE]"
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}

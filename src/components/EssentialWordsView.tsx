import { useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { ESSENTIAL_CATEGORIES, ESSENTIAL_WORDS } from "../data/essential1000";
import type { EssentialWord } from "../types";
import { generateAIContent } from "../utils/aiGenerate";
import { AIGeneratePanel } from "./AIGeneratePanel";
import { AudioButtons } from "./AudioButtons";

interface EssentialWordsViewProps {
  learnedWords: string[];
  onToggleWord: (word: string) => void;
}

const PAGE_SIZE = 25;

export function EssentialWordsView({ learnedWords, onToggleWord }: EssentialWordsViewProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [page, setPage] = useState(0);
  const [onlyUnlearned, setOnlyUnlearned] = useState(false);

  const learnedSet = useMemo(() => new Set(learnedWords.map((w) => w.toLowerCase())), [learnedWords]);
  const totalCount = ESSENTIAL_WORDS.length;
  const learnedCount = ESSENTIAL_WORDS.filter((w) => learnedSet.has(w.word.toLowerCase())).length;
  const pct = totalCount > 0 ? Math.round((learnedCount / totalCount) * 100) : 0;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ESSENTIAL_WORDS.filter((w) => {
      if (category !== "All" && w.category !== category) return false;
      if (onlyUnlearned && learnedSet.has(w.word.toLowerCase())) return false;
      if (!q) return true;
      return (
        w.word.toLowerCase().includes(q) ||
        w.mizo.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });
  }, [search, category, onlyUnlearned, learnedSet]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const slice = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const [aiWords, setAiWords] = useState<EssentialWord[]>([]);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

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
        topic: topic || (category !== "All" ? `${category} vocabulary` : "High-frequency everyday English words"),
        level,
        quantity,
        previousItems: aiWords.map((w) => w.word),
      });
      const stamped: EssentialWord[] = (data.items || []).map((w, idx) => ({
        rank: idx + 1,
        word: w.word,
        pronunciation: w.pronunciation,
        mizo: w.mizo,
        exampleEn: w.exampleEn,
        exampleMz: w.exampleMz,
        category: w.partOfSpeech || "AI",
      }));
      setAiWords((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate words.");
    } finally {
      setGenLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <AIGeneratePanel
        title="AI Generate Extra Vocabulary"
        description="Generate more words by topic, difficulty, or category"
        placeholder="e.g. Action verbs, interview words, banking, technology..."
        suggestions={["Daily verbs", "Office & Job", "Feelings & Mood", "Technology"]}
        quantityOptions={[5, 8, 10]}
        defaultQuantity={5}
        quantityLabel="Words"
        loading={genLoading}
        error={genError}
        hasGenerated={aiWords.length > 0}
        onGenerate={handleGenerate}
        onClear={() => setAiWords([])}
      />

      {aiWords.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#CFE1D9] divide-y divide-[#EEF1EC] overflow-hidden">
          {aiWords.map((w) => {
            const done = learnedSet.has(w.word.toLowerCase());
            return (
              <div
                key={`ai-${w.word}-${w.rank}`}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F9FCFA]"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-[#1B5E4B]">AI</span>
                    <span className="text-lg font-bold text-[#14211D]">{w.word}</span>
                    <span className="text-xs text-[#6C7B75]">/{w.pronunciation}/</span>
                    <span className="text-xs text-[#6C7B75]">· {w.category}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#1B5E4B] mt-0.5">= {w.mizo}</p>
                  <p className="text-sm text-[#35443E] mt-1">{w.exampleEn}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <AudioButtons text={`${w.word}. ${w.exampleEn}`} compact />
                  <button
                    type="button"
                    onClick={() => onToggleWord(w.word)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border transition ${
                      done
                        ? "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]"
                        : "bg-white border-[#DFE4DE] text-[#35443E] hover:bg-[#E8F2EE]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{done ? "Learned" : "Mark Learned"}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#14211D]">
              Essential 1000 Words
            </h2>
            <p className="text-sm text-[#4E5D57] mt-0.5">
              Most frequently used English words with Mizo meanings, pronunciation, example sentences, and progress tracking.
            </p>
          </div>
          <p className="text-sm font-bold text-[#1B5E4B] tabular-nums whitespace-nowrap">
            {learnedCount} / {totalCount} ({pct}%)
          </p>
        </div>

        <div className="h-2.5 rounded-full bg-[#EEF1EC] overflow-hidden">
          <div
            className="h-full bg-[#1B5E4B] transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${Math.max(0.01, learnedCount / Math.max(1, totalCount))})` }}
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4.5 h-4.5 text-[#6C7B75] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search words (English or Mizo)..."
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setOnlyUnlearned((v) => !v);
              setPage(0);
            }}
            className={`min-h-[46px] px-4 rounded-xl text-sm font-medium border cursor-pointer whitespace-nowrap ${
              onlyUnlearned
                ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E]"
            }`}
          >
            {onlyUnlearned ? "La thiam lo chauh" : "Zawng zawng en"}
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {ESSENTIAL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(0);
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition ${
                category === cat
                  ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                  : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      <div className="rounded-3xl bg-white border border-[#DFE4DE] divide-y divide-[#EEF1EC] overflow-hidden">
        {slice.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#4E5D57]">
            No matching words found. Try another search term.
          </p>
        ) : (
          slice.map((w) => {
            const done = learnedSet.has(w.word.toLowerCase());
            return (
              <div
                key={`${w.rank}-${w.word}`}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-xs font-medium text-[#6C7B75] tabular-nums">
                      #{w.rank}
                    </span>
                    <span className="text-lg font-bold text-[#14211D]">{w.word}</span>
                    <span className="text-xs text-[#6C7B75]">/{w.pronunciation}/</span>
                    <span className="text-xs text-[#6C7B75]">· {w.category}</span>
                  </div>
                  <p className="text-sm font-semibold text-[#1B5E4B] mt-0.5">= {w.mizo}</p>
                  <p className="text-sm text-[#35443E] mt-1">{w.exampleEn}</p>
                  <p className="text-xs text-[#6C7B75]">{w.exampleMz}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <AudioButtons text={`${w.word}. ${w.exampleEn}`} compact />
                  <button
                    type="button"
                    onClick={() => onToggleWord(w.word)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border transition ${
                      done
                        ? "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]"
                        : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E] hover:bg-[#E8F2EE]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{done ? "Learned" : "Mark Learned"}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3 px-1">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DFE4DE] text-sm font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Hmasa</span>
          </button>
          <span className="text-sm font-medium text-[#4E5D57] tabular-nums">
            Phek {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage + 1 >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#DFE4DE] text-sm font-medium inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
          >
            <span>Dawtleh</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

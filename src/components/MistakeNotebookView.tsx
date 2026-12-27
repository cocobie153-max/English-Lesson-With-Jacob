import { useMemo, useState } from "react";
import { CheckCircle2, RotateCcw, Trash2, XCircle, ArrowRight, BookMarked } from "lucide-react";
import type { MistakeCategory, MistakeRecord } from "../types";

interface MistakeNotebookViewProps {
  mistakes: MistakeRecord[];
  onToggleMastered: (id: string) => void;
  onDelete: (id: string) => void;
  onCompleteRevision: (reviewedIds: string[], scorePct: number) => void;
}

export function MistakeNotebookView({
  mistakes,
  onToggleMastered,
  onDelete,
  onCompleteRevision,
}: MistakeNotebookViewProps) {
  const [filter, setFilter] = useState<"all" | MistakeCategory>("all");
  const [quizActive, setQuizActive] = useState(false);
  const [quizIdx, setQuizIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const filtered = mistakes.filter((m) => filter === "all" || m.category === filter);
  const activeCount = mistakes.filter((m) => !m.mastered).length;

  const quizPool = useMemo(() => {
    const unmastered = mistakes.filter((m) => !m.mastered);
    const source = unmastered.length > 0 ? unmastered : mistakes;
    return source.slice(0, 10).map((m) => {
      const swap = m.id.charCodeAt(m.id.length - 1) % 2 === 0;
      return {
        mistake: m,
        options: swap ? [m.right, m.wrong] : [m.wrong, m.right],
        answer: swap ? 0 : 1,
      };
    });
  }, [mistakes]);

  const startQuiz = () => {
    setQuizIdx(0);
    setPicked(null);
    setScore(0);
    setQuizDone(false);
    setQuizActive(true);
  };

  if (quizActive && quizPool.length > 0) {
    const item = quizPool[quizIdx];
    return (
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 max-w-2xl space-y-5">
        {!quizDone ? (
          <>
            <div className="flex items-center justify-between text-xs text-[#6C7B75] tabular-nums">
              <span>Weekly Revision Quiz · {quizIdx + 1} / {quizPool.length}</span>
              <span>Score: {score}</span>
            </div>
            <p className="text-sm text-[#4E5D57]">
              Khawi zawk nge dik? ({item.mistake.category} · {item.mistake.source})
            </p>
            <div className="space-y-3">
              {item.options.map((opt, idx) => {
                const isPicked = picked === idx;
                const isRight = idx === item.answer;
                let cls = "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D] hover:bg-[#E8F2EE]";
                if (picked !== null) {
                  if (isRight) cls = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
                  else if (isPicked) cls = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={picked !== null}
                    onClick={() => {
                      setPicked(idx);
                      if (idx === item.answer) setScore((s) => s + 1);
                    }}
                    className={`w-full min-h-[54px] px-4 py-3 rounded-xl border text-left text-base font-medium flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                  >
                    <span>{opt}</span>
                    {picked !== null && isRight && <CheckCircle2 className="w-5 h-5 text-[#1B5E4B] shrink-0" />}
                    {picked !== null && isPicked && !isRight && <XCircle className="w-5 h-5 text-[#B42318] shrink-0" />}
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <>
                <div className="rounded-2xl bg-[#F6F7F5] p-4 text-sm text-[#35443E]">
                  <p className="font-semibold text-[#14211D] mb-1">Mizo hrilhfiahna:</p>
                  <p>{item.mistake.explainMz}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (quizIdx + 1 < quizPool.length) {
                      setQuizIdx((i) => i + 1);
                      setPicked(null);
                    } else {
                      const pct = Math.round(((score + (picked === item.answer ? 0 : 0)) / quizPool.length) * 100);
                      setQuizDone(true);
                      onCompleteRevision(quizPool.map((q) => q.mistake.id), pct);
                    }
                  }}
                  className="w-full min-h-[50px] rounded-xl bg-[#1B5E4B] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{quizIdx + 1 < quizPool.length ? "Dawtleh" : "Result en rawh"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </>
            )}
          </>
        ) : (
          <div className="text-center py-4 space-y-4">
            <p className="text-sm text-[#4E5D57]">Weekly Mistake Revision Result</p>
            <p className="text-5xl font-bold text-[#1B5E4B] tabular-nums">
              {score} / {quizPool.length}
            </p>
            <p className="text-sm text-[#35443E]">
              Tha lutuk! Tihsual i ennawn hian a dik zawk i hre reng mai ang.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startQuiz}
                className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Ti nawn rawh</span>
              </button>
              <button
                type="button"
                onClick={() => setQuizActive(false)}
                className="min-h-[46px] px-5 rounded-xl bg-[#EEF1EC] text-[#35443E] font-medium cursor-pointer"
              >
                Notebook-ah kir
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14211D]">
            Mistake Notebook (Tihsual Chhinchhiahna)
          </h2>
          <p className="text-sm text-[#4E5D57] mt-1">
            Grammar quiz, exam, writing check, live voice leh speaking challenge-a i tihsual zawng zawng a in-save nghal a, kar tin ennawn quiz a siam thin.
          </p>
          <p className="text-xs font-semibold text-[#1B5E4B] mt-2 tabular-nums">
            La thiam loh: {activeCount} · Zawng zawng: {mistakes.length}
          </p>
        </div>

        <button
          type="button"
          disabled={mistakes.length === 0}
          onClick={startQuiz}
          className="min-h-[48px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
        >
          Weekly Quiz tan rawh
        </button>
      </section>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(["all", "grammar", "vocabulary", "pronunciation", "spelling"] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`min-h-[40px] px-4 rounded-xl text-sm font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer border ${
              filter === cat
                ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                : "bg-white border-[#DFE4DE] text-[#35443E]"
            }`}
          >
            {cat === "all" ? `Zawng zawng (${mistakes.length})` : cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#DFE4DE] p-8 text-center">
          <BookMarked className="w-8 h-8 text-[#1B5E4B] mx-auto mb-2.5" />
          <p className="text-base font-semibold text-[#14211D]">
            Tihsual chhinchhiah a la awm lo!
          </p>
          <p className="text-sm text-[#4E5D57] mt-1 max-w-md mx-auto">
            Grammar quiz, Exam mode, Writing Studio emaw Live Voice i hman hunah i tihsual te hetah a lo in-save zel ang.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => (
            <article
              key={m.id}
              className="rounded-2xl bg-white border border-[#DFE4DE] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#6C7B75] capitalize">
                  {m.category} · {m.source}
                </p>
                <p className="text-sm text-[#B42318] line-through">{m.wrong}</p>
                <p className="text-base font-bold text-[#1B5E4B]">{m.right}</p>
                <p className="text-sm text-[#35443E]">{m.explainMz}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleMastered(m.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer border ${
                    m.mastered
                      ? "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]"
                      : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E]"
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{m.mastered ? "Thiam tawh" : "Mark thiam"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(m.id)}
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F6F7F5] text-[#6C7B75] hover:bg-[#FEE4E2] hover:text-[#B42318] flex items-center justify-center cursor-pointer"
                  aria-label="Delete mistake"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

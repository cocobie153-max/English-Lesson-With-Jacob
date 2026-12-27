import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { GRAMMAR_LESSONS } from "../data/grammarData";
import type { GrammarLesson, MistakeCategory, UserProgress } from "../types";
import { AudioButtons } from "./AudioButtons";
import { ExamModeView } from "./ExamModeView";
import { ColorTokenRow, PartsOfSpeechView, SvoLabView } from "./GrammarLab";
import { MistakeNotebookView } from "./MistakeNotebookView";

interface GrammarViewProps {
  progress: UserProgress;
  initialSubTab?: string;
  selectedLessonId: number | null;
  onSelectLesson: (id: number | null) => void;
  onCompleteLesson: (
    lessonId: number,
    quizScore: number,
    wrongItems: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => void;
  onToggleMistakeMastered: (id: string) => void;
  onDeleteMistake: (id: string) => void;
  onCompleteRevision: (reviewedIds: string[], scorePct: number) => void;
  onFinishExam: (
    examId: string,
    score: number,
    total: number,
    wrongItems: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => void;
}

export function GrammarView({
  progress,
  initialSubTab,
  selectedLessonId,
  onSelectLesson,
  onCompleteLesson,
  onToggleMistakeMastered,
  onDeleteMistake,
  onCompleteRevision,
  onFinishExam,
}: GrammarViewProps) {
  const [levelFilter, setLevelFilter] = useState<"All" | "Easy" | "Medium" | "Advanced">("All");
  const [viewMode, setViewMode] = useState<"lessons" | "svo" | "pos" | "mistakes" | "exam">(
    initialSubTab === "mistakes" || initialSubTab === "exam" || initialSubTab === "svo" || initialSubTab === "pos"
      ? initialSubTab
      : "lessons"
  );

  const activeLesson = selectedLessonId
    ? GRAMMAR_LESSONS.find((l) => l.id === selectedLessonId) || null
    : null;

  if (activeLesson) {
    return (
      <LessonDetail
        lesson={activeLesson}
        previousScore={progress.quizScores[activeLesson.id]}
        isCompleted={progress.completedLessons.includes(activeLesson.id)}
        onBack={() => onSelectLesson(null)}
        onComplete={(score, wrongItems) => onCompleteLesson(activeLesson.id, score, wrongItems)}
        onNextLesson={() => {
          const next = GRAMMAR_LESSONS.find((l) => l.id === activeLesson.id + 1);
          if (next) {
            onSelectLesson(next.id);
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            onSelectLesson(null);
          }
        }}
      />
    );
  }

  const filtered =
    levelFilter === "All"
      ? GRAMMAR_LESSONS
      : GRAMMAR_LESSONS.filter((l) => l.level === levelFilter);

  return (
    <div className="space-y-5 animate-soft-enter">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
            Grammar &amp; Foundation
          </h1>
          <p className="text-sm sm:text-base text-[#4E5D57] mt-1">
            Lesson 1: I am/He is → Parts of Speech (2–4, 7–10) → S+V &amp; S+V+O (5–6) → Tenses &amp; Polite English.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#1B5E4B] tabular-nums whitespace-nowrap">
          Zawh tawh: {progress.completedLessons.length} / {GRAMMAR_LESSONS.length}
        </p>
      </header>

      {/* Primary Grammar Section Switcher */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setViewMode("lessons")}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
            viewMode === "lessons" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          Lessons ({GRAMMAR_LESSONS.length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode("pos")}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
            viewMode === "pos" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          Parts of Speech (8)
        </button>
        <button
          type="button"
          onClick={() => setViewMode("svo")}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
            viewMode === "svo" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          S + V + O Lab
        </button>
        <button
          type="button"
          onClick={() => setViewMode("mistakes")}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
            viewMode === "mistakes" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          Mistakes ({progress.mistakes.filter((m) => !m.mastered).length})
        </button>
        <button
          type="button"
          onClick={() => setViewMode("exam")}
          className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
            viewMode === "exam" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          Exam Mode
        </button>
      </div>

      {viewMode === "svo" && <SvoLabView />}
      {viewMode === "pos" && <PartsOfSpeechView />}
      {viewMode === "mistakes" && (
        <MistakeNotebookView
          mistakes={progress.mistakes}
          onToggleMastered={onToggleMistakeMastered}
          onDelete={onDeleteMistake}
          onCompleteRevision={onCompleteRevision}
        />
      )}
      {viewMode === "exam" && (
        <ExamModeView attempts={progress.examAttempts} onFinishExam={onFinishExam} />
      )}

      {viewMode === "lessons" && (
        <>
          {/* Interactive Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
            {(["All", "Easy", "Medium", "Advanced"] as const).map((lvl) => {
              const active = levelFilter === lvl;
              const label =
                lvl === "All"
                  ? `Zawng zawng (${GRAMMAR_LESSONS.length})`
                  : lvl === "Easy"
                  ? "Awlsam"
                  : lvl === "Medium"
                  ? "A lai"
                  : "Sanga";
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`px-4 min-h-[40px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-white text-[#14211D] shadow-xs"
                      : "text-[#4E5D57] hover:text-[#14211D]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

      {/* Lessons Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filtered.map((lesson) => {
          const done = progress.completedLessons.includes(lesson.id);
          const score = progress.quizScores[lesson.id];
          return (
            <button
              key={lesson.id}
              type="button"
              onClick={() => {
                onSelectLesson(lesson.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="group rounded-2xl bg-white border border-[#DFE4DE] p-5 text-left hover:border-[#1B5E4B]/50 transition cursor-pointer flex flex-col justify-between min-h-[132px]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#6C7B75] mb-2 tabular-nums">
                  <span>
                    Lesson {lesson.id} ·{" "}
                    {lesson.level === "Easy"
                      ? "Awlsam"
                      : lesson.level === "Medium"
                      ? "A lai"
                      : "Sanga"}
                  </span>
                  {done && (
                    <span className="inline-flex items-center gap-1 text-[#1B5E4B] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {score !== undefined ? `${score}/10` : "Zawh"}
                    </span>
                  )}
                </div>
                <h2 className="text-base font-semibold text-[#14211D] group-hover:text-[#1B5E4B] transition-colors">
                  {lesson.title}
                </h2>
                <p className="text-sm text-[#4E5D57] mt-1">{lesson.titleMz}</p>
              </div>
            </button>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
}

interface LessonDetailProps {
  lesson: GrammarLesson;
  previousScore?: number;
  isCompleted: boolean;
  onBack: () => void;
  onComplete: (
    score: number,
    wrongItems: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => void;
  onNextLesson: () => void;
}

function LessonDetail({
  lesson,
  previousScore,
  isCompleted,
  onBack,
  onComplete,
  onNextLesson,
}: LessonDetailProps) {
  const [section, setSection] = useState<"learn" | "quiz">("learn");
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [wrongList, setWrongList] = useState<
    { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  >([]);
  const [quizDone, setQuizDone] = useState(false);

  const currentQ = lesson.quiz[qIndex];

  const resetQuiz = () => {
    setQIndex(0);
    setPicked(null);
    setScore(0);
    setWrongList([]);
    setQuizDone(false);
  };

  const handlePick = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    if (optIdx === currentQ.answer) {
      setScore((s) => s + 1);
    } else {
      setWrongList((prev) => [
        ...prev,
        {
          category: "grammar",
          wrong: `${currentQ.q} → ${currentQ.options[optIdx]}`,
          right: currentQ.options[currentQ.answer],
          explainMz: currentQ.explainMz,
          source: `Grammar Lesson ${lesson.id}`,
        },
      ]);
    }
  };

  const handleNextQ = () => {
    if (qIndex + 1 < lesson.quiz.length) {
      setQIndex((i) => i + 1);
      setPicked(null);
    } else {
      const finalScore = score;
      setQuizDone(true);
      onComplete(finalScore, wrongList);
    }
  };

  return (
    <div className="space-y-5 animate-soft-enter max-w-3xl mx-auto">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-medium text-[#35443E] hover:bg-[#EEF1EC] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Lesson {GRAMMAR_LESSONS.length}</span>
        </button>

        {isCompleted && (
          <span className="text-xs font-semibold text-[#1B5E4B] inline-flex items-center gap-1 tabular-nums">
            <CheckCircle2 className="w-4 h-4" />
            Zawh tawh{previousScore !== undefined ? ` (${previousScore}/10)` : ""}
          </span>
        )}
      </div>

      {/* Header */}
      <div className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
        <p className="text-xs font-medium text-[#1B5E4B] mb-1.5 tabular-nums">
          Lesson {lesson.id} of {GRAMMAR_LESSONS.length} ·{" "}
          {lesson.level === "Easy"
            ? "Awlsam"
            : lesson.level === "Medium"
            ? "A lai"
            : "Sanga"}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
          {lesson.title}
        </h1>
        <p className="text-base text-[#4E5D57] mt-1">{lesson.titleMz}</p>

        <div className="mt-5 flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setSection("learn")}
            className={`flex-1 sm:flex-initial px-5 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              section === "learn"
                ? "bg-white text-[#14211D] shadow-xs"
                : "text-[#4E5D57]"
            }`}
          >
            Zirna (Explanation)
          </button>
          <button
            type="button"
            onClick={() => setSection("quiz")}
            className={`flex-1 sm:flex-initial px-5 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap ${
              section === "quiz"
                ? "bg-white text-[#14211D] shadow-xs"
                : "text-[#4E5D57]"
            }`}
          >
            Quiz (Zawhna 10)
          </button>
        </div>
      </div>

      {section === "learn" ? (
        <div className="space-y-5">
          {/* Rule + Mizo Explanation */}
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-4">
            <div className="rounded-2xl bg-[#E8F2EE] p-4">
              <p className="text-xs font-medium text-[#14493A] mb-1">
                Formula (Hriat reng tur)
              </p>
              <p className="text-base sm:text-lg font-bold text-[#14211D]">
                {lesson.ruleSummary}
              </p>
            </div>

            {lesson.colorBreakdown && (
              <div className="rounded-2xl bg-[#F6F7F5] p-4">
                <p className="text-xs font-semibold text-[#6C7B75] mb-2">
                  Color-coded example:
                </p>
                <ColorTokenRow
                  tokens={lesson.colorBreakdown.tokens}
                  mz={lesson.colorBreakdown.mz}
                />
              </div>
            )}

            <div>
              <h2 className="text-lg font-semibold text-[#14211D] mb-2">
                Mizo tawnga hrilhfiahna
              </h2>
              <p className="text-base text-[#35443E] leading-relaxed">
                {lesson.explanationMz}
              </p>
            </div>

            <div className="pt-3 border-t border-[#EEF1EC]">
              <h3 className="text-sm font-semibold text-[#14211D] mb-2.5">
                Thu pawimawh awmzia
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {lesson.keyWords.map((kw) => (
                  <div
                    key={kw.en}
                    className="flex items-baseline justify-between gap-2 py-2 px-3 rounded-xl bg-[#F6F7F5]"
                  >
                    <span className="font-semibold text-[#14211D]">{kw.en}</span>
                    <span className="text-sm text-[#4E5D57] text-right">{kw.mz}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 5 Example Sentences */}
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
            <h2 className="text-lg font-semibold text-[#14211D] mb-4">
              Entirna 5 (Example sentences)
            </h2>
            <div className="divide-y divide-[#EEF1EC]">
              {lesson.examples.map((ex, i) => (
                <div key={ex.en} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-[#14211D]">
                      {i + 1}. {ex.en}
                    </p>
                    <p className="text-sm text-[#4E5D57] mt-0.5">{ex.mz}</p>
                  </div>
                  <AudioButtons text={ex.en} compact />
                </div>
              ))}
            </div>
          </section>

          {/* Common Mistakes by Mizo Speakers */}
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
            <h2 className="text-lg font-semibold text-[#14211D] flex items-center gap-2 mb-4">
              <AlertTriangle className="w-5 h-5 text-[#B45309]" />
              <span>Mizo tawnga tihsual thin</span>
            </h2>
            <div className="space-y-3">
              {lesson.commonMistakes.map((m) => (
                <div key={m.wrong} className="rounded-2xl bg-[#F6F7F5] p-4 space-y-1.5">
                  <p className="text-sm text-[#B42318] line-through">
                    Ti suh: {m.wrong}
                  </p>
                  <p className="text-base font-semibold text-[#1B5E4B]">
                    He tiangin sawi rawh: {m.right}
                  </p>
                  <p className="text-sm text-[#4E5D57]">{m.reasonMz}</p>
                </div>
              ))}
            </div>
          </section>

          <button
            type="button"
            onClick={() => {
              setSection("quiz");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="w-full min-h-[54px] rounded-2xl bg-[#1B5E4B] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#14493A] active:scale-[0.98] transition cursor-pointer"
          >
            <span>Quiz zawhna 10 chhang rawh</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      ) : (
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
          {!quizDone ? (
            <div>
              <div className="flex items-center justify-between text-xs text-[#6C7B75] mb-2 tabular-nums">
                <span>
                  Zawhna {qIndex + 1} / {lesson.quiz.length}
                </span>
                <span>Score: {score}</span>
              </div>
              <div className="h-2 rounded-full bg-[#EEF1EC] overflow-hidden mb-5">
                <div
                  className="h-full bg-[#1B5E4B] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${(qIndex + 1) / lesson.quiz.length})` }}
                />
              </div>

              <p className="text-xl font-semibold text-[#14211D] mb-5 leading-snug">
                {currentQ.q}
              </p>

              <div className="space-y-3">
                {currentQ.options.map((opt, idx) => {
                  const isPicked = picked === idx;
                  const isRight = idx === currentQ.answer;
                  let cls =
                    "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D] hover:bg-[#EEF1EC]";
                  if (picked !== null) {
                    if (isRight) {
                      cls = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
                    } else if (isPicked && !isRight) {
                      cls = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
                    } else {
                      cls = "bg-[#F6F7F5] border-[#E6EBE5] text-[#6C7B75]";
                    }
                  }
                  return (
                    <button
                      key={`${qIndex}-${opt}`}
                      type="button"
                      onClick={() => handlePick(idx)}
                      disabled={picked !== null}
                      className={`w-full min-h-[52px] px-4 rounded-xl border text-left text-base font-medium flex items-center justify-between transition cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <span>{opt}</span>
                      {picked !== null && isRight && (
                        <CheckCircle2 className="w-5 h-5 text-[#1B5E4B] shrink-0" />
                      )}
                      {picked !== null && isPicked && !isRight && (
                        <XCircle className="w-5 h-5 text-[#B42318] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {picked !== null && (
                <div className="mt-5 rounded-2xl bg-[#F6F7F5] p-4 text-sm text-[#35443E]">
                  <p className="font-semibold mb-1">
                    {picked === currentQ.answer
                      ? "Tha lutuk! A dik e."
                      : "Dik lo deuh, mahse bei zel rawh:"}
                  </p>
                  <p>{currentQ.explainMz}</p>
                </div>
              )}

              {picked !== null && (
                <button
                  type="button"
                  onClick={handleNextQ}
                  className="mt-5 w-full min-h-[52px] rounded-xl bg-[#1B5E4B] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#14493A] cursor-pointer"
                >
                  <span>
                    {qIndex + 1 < lesson.quiz.length
                      ? "Zawhna dawtleh"
                      : "Result en rawh"}
                  </span>
                  <ArrowRight className="w-4.5 h-4.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="text-center py-4">
              <p className="text-sm text-[#4E5D57]">Lesson {lesson.id} Quiz Result</p>
              <p className="text-5xl font-bold text-[#1B5E4B] font-display tabular-nums mt-1">
                {score} / {lesson.quiz.length}
              </p>
              <p className="mt-3 text-lg font-semibold text-[#14211D]">
                {score >= 8
                  ? "Tha lutuk! I hre chiang hle mai!"
                  : score >= 5
                  ? "I ti tha e! Ennawn leh la i thiam zual ang."
                  : "A pawi lo! Hrilhfiahna chhiar nawn la bei leh rawh."}
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  type="button"
                  onClick={onNextLesson}
                  className="min-h-[50px] px-6 rounded-xl bg-[#1B5E4B] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#14493A] cursor-pointer"
                >
                  <span>
                    {lesson.id < GRAMMAR_LESSONS.length
                      ? `Lesson ${lesson.id + 1}-ah kal rawh`
                      : "Lesson list-ah kir rawh"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={resetQuiz}
                  className="min-h-[50px] px-5 rounded-xl bg-[#EEF1EC] text-[#35443E] font-medium text-base inline-flex items-center justify-center gap-1.5 hover:bg-[#E1E6DF] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Quiz ti nawn</span>
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

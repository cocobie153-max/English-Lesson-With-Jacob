import { useEffect, useState } from "react";
import { CheckCircle2, Clock, FileCheck2, RotateCcw, XCircle } from "lucide-react";
import { EXAM_PAPERS } from "../data/examsAndMissionsData";
import type { ExamAttempt, ExamPaper, MistakeCategory } from "../types";
import { generateAIContent } from "../utils/aiGenerate";
import { AIGeneratePanel } from "./AIGeneratePanel";

interface ExamModeViewProps {
  attempts: ExamAttempt[];
  onFinishExam: (
    examId: string,
    score: number,
    total: number,
    wrongItems: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => void;
}

export function ExamModeView({ attempts, onFinishExam }: ExamModeViewProps) {
  const [selectedPaper, setSelectedPaper] = useState<ExamPaper | null>(null);
  const [aiPapers, setAiPapers] = useState<ExamPaper[]>([]);
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  const allPapers = [...aiPapers, ...EXAM_PAPERS];

  const handleGenerateTest = async ({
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
        title: string;
        subtitle: string;
        durationMinutes: number;
        questions: {
          section: string;
          q: string;
          options: string[];
          answer: number;
          category: MistakeCategory;
          explainMz: string;
        }[];
      }>({
        contentType: "test",
        topic: topic || "Mixed Grammar, Vocabulary, and Spelling",
        level,
        quantity,
        previousItems: allPapers.flatMap((p) => p.questions.slice(0, 6).map((q) => q.q)),
      });
      const paper: ExamPaper = {
        id: `ai-test-${Date.now()}` as ExamPaper["id"],
        title: data.title,
        subtitleMz: data.subtitle,
        durationMinutes: Math.max(3, Math.min(30, Number(data.durationMinutes) || 10)),
        questions: (data.questions || []).map((q, i) => ({
          ...q,
          id: `ai-q-${Date.now()}-${i}`,
        })),
      };
      setAiPapers((prev) => (mode === "more" ? [paper, ...prev] : [paper]));
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not generate test.");
    } finally {
      setGenLoading(false);
    }
  };

  const handleSubmit = (paper: ExamPaper) => {
    let score = 0;
    const wrongItems: {
      category: MistakeCategory;
      wrong: string;
      right: string;
      explainMz: string;
      source: string;
    }[] = [];

    for (const q of paper.questions) {
      const picked = answers[q.id];
      if (picked === q.answer) {
        score += 1;
      } else {
        wrongItems.push({
          category: q.category,
          wrong: picked !== undefined ? `${q.q} → ${q.options[picked]}` : `${q.q} (Chhan loh)`,
          right: q.options[q.answer],
          explainMz: q.explainMz,
          source: paper.title,
        });
      }
    }

    setSubmitted(true);
    onFinishExam(paper.id, score, paper.questions.length, wrongItems);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!selectedPaper || submitted) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleSubmit(selectedPaper);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  });

  if (!selectedPaper) {
    return (
      <div className="space-y-4">
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6">
          <h2 className="text-xl font-bold text-[#14211D]">
            Examination Mode (College · MPSC · SSC)
          </h2>
          <p className="text-sm text-[#4E5D57] mt-1">
            Practice timed College, MPSC, and SSC-style tests. Wrong answers are saved to your Mistake Notebook with Mizo explanations.
          </p>
        </section>

        <AIGeneratePanel
          title="AI Generate Custom Test"
          description="Create a fresh timed exam on any topic, difficulty, or question count"
          placeholder="e.g. Tenses test, MPSC English mock, prepositions, vocabulary quiz..."
          suggestions={["Tenses & Verbs", "MPSC English", "Prepositions", "Spelling & Vocab"]}
          quantityOptions={[5, 8, 10, 15]}
          defaultQuantity={10}
          quantityLabel="Questions"
          loading={genLoading}
          error={genError}
          hasGenerated={aiPapers.length > 0}
          onGenerate={handleGenerateTest}
          onClear={() => setAiPapers([])}
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {allPapers.map((paper) => {
            const best = attempts
              .filter((a) => a.examId === paper.id)
              .reduce((max, a) => Math.max(max, Math.round((a.score / a.total) * 100)), 0);
            const tried = attempts.some((a) => a.examId === paper.id);

            return (
              <div
                key={paper.id}
                className="rounded-3xl bg-white border border-[#DFE4DE] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#6C7B75] mb-2 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {paper.durationMinutes} mins
                    </span>
                    {tried && (
                      <span className="font-semibold text-[#1B5E4B]">Best: {best}%</span>
                    )}
                  </div>
                  <h3 className="text-lg font-bold text-[#14211D]">{paper.title}</h3>
                  <p className="text-sm text-[#4E5D57] mt-1">{paper.subtitleMz}</p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPaper(paper);
                    setAnswers({});
                    setSecondsLeft(paper.durationMinutes * 60);
                    setSubmitted(false);
                  }}
                  className="min-h-[46px] px-4 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] cursor-pointer"
                >
                  Start Exam
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const scoreCount = selectedPaper.questions.filter((q) => answers[q.id] === q.answer).length;

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="sticky top-14 md:top-16 z-20 rounded-2xl bg-white border border-[#DFE4DE] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-[#14211D]">{selectedPaper.title}</p>
          <p className="text-xs text-[#4E5D57] tabular-nums">
            Answered: {Object.keys(answers).length} / {selectedPaper.questions.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-xl text-sm font-bold tabular-nums inline-flex items-center gap-1.5 ${
              secondsLeft < 60 && !submitted
                ? "bg-[#FEE4E2] text-[#B42318]"
                : "bg-[#E8F2EE] text-[#14493A]"
            }`}
          >
            <Clock className="w-4 h-4" />
            {mins}:{secs}
          </span>
          {!submitted && (
            <button
              type="button"
              onClick={() => handleSubmit(selectedPaper)}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#1B5E4B] text-white text-xs font-semibold cursor-pointer"
            >
              Submit
            </button>
          )}
        </div>
      </div>

      {submitted && (
        <section className="rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-6 text-center space-y-2">
          <FileCheck2 className="w-8 h-8 text-[#1B5E4B] mx-auto" />
          <p className="text-sm text-[#14493A] font-medium">Exam Result</p>
          <p className="text-4xl font-bold text-[#14211D] tabular-nums">
            {scoreCount} / {selectedPaper.questions.length}
          </p>
          <p className="text-sm text-[#2D5A4C]">
            All mistakes have been saved to your Mistake Notebook. Review the Mizo explanations below.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setSecondsLeft(selectedPaper.durationMinutes * 60);
                setSubmitted(false);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retake Exam</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedPaper(null)}
              className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE1D9] text-[#14211D] text-sm font-medium cursor-pointer"
            >
              Choose Another Exam
            </button>
          </div>
        </section>
      )}

      <div className="space-y-3">
        {selectedPaper.questions.map((q, idx) => {
          const picked = answers[q.id];
          return (
            <article key={q.id} className="rounded-2xl bg-white border border-[#DFE4DE] p-5 space-y-3">
              <p className="text-xs font-medium text-[#6C7B75]">
                Q{idx + 1} · {q.section}
              </p>
              <p className="text-base font-semibold text-[#14211D]">{q.q}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRight = optIdx === q.answer;
                  let cls = "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D]";
                  if (submitted) {
                    if (isRight) cls = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
                    else if (isPicked) cls = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
                  } else if (isPicked) {
                    cls = "bg-[#1B5E4B] border-[#1B5E4B] text-white";
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-left text-sm font-medium flex items-center justify-between gap-2 cursor-pointer ${cls}`}
                    >
                      <span>{opt}</span>
                      {submitted && isRight && <CheckCircle2 className="w-4 h-4 text-[#1B5E4B] shrink-0" />}
                      {submitted && isPicked && !isRight && <XCircle className="w-4 h-4 text-[#B42318] shrink-0" />}
                    </button>
                  );
                })}
              </div>
              {submitted && (
                <p className="text-sm text-[#35443E] bg-[#F6F7F5] rounded-xl p-3">
                  <strong className="text-[#14211D]">Mizo:</strong> {q.explainMz}
                </p>
              )}
            </article>
          );
        })}
      </div>

      {!submitted && (
        <button
          type="button"
          onClick={() => handleSubmit(selectedPaper)}
          className="w-full min-h-[52px] rounded-2xl bg-[#1B5E4B] text-white font-semibold text-base hover:bg-[#14493A] cursor-pointer"
        >
          Submit Exam &amp; View Results
        </button>
      )}
    </div>
  );
}

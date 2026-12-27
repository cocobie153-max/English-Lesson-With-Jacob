import { useState } from "react";
import { X, CheckCircle2, XCircle, ArrowRight } from "lucide-react";
import { LEVEL_TEST_QUESTIONS } from "../data/tipsData";

interface LevelTestModalProps {
  onClose: () => void;
  onComplete: (result: {
    score: number;
    total: number;
    labelMz: string;
    recommendedLesson: number;
  }) => void;
  onOpenLesson: (lessonId: number) => void;
}

export function LevelTestModal({ onClose, onComplete, onOpenLesson }: LevelTestModalProps) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = LEVEL_TEST_QUESTIONS[step];
  const total = LEVEL_TEST_QUESTIONS.length;

  const handleChoose = (idx: number) => {
    if (selected !== null) return;
    setSelected(idx);
    if (idx === current.answer) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (step + 1 < total) {
      setStep((s) => s + 1);
      setSelected(null);
    } else {
      const finalScore = score;
      const labelMz =
        finalScore <= 3
          ? "A bul tan tur (Beginner — Lesson 1 atangin)"
          : finalScore <= 6
          ? "A lai (Elementary — Lesson 8 atangin)"
          : "A tha hle (Pre-Intermediate — Lesson 17 atangin)";
      const recommendedLesson = finalScore <= 3 ? 1 : finalScore <= 6 ? 8 : 17;
      setFinished(true);
      onComplete({ score: finalScore, total, labelMz, recommendedLesson });
    }
  };

  const recommended = score <= 3 ? 1 : score <= 6 ? 8 : 17;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#14211D]/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-test-title"
    >
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-xl animate-soft-enter max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#E6EBE5]">
          <div>
            <h2 id="level-test-title" className="text-xl font-semibold text-[#14211D]">
              Level Test (Thiamna enchhinna)
            </h2>
            <p className="text-sm text-[#4E5D57]">
              Khawi lesson atanga tan tur nge tih hriat nan zawhna 8 chhang rawh.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#4E5D57] hover:bg-[#EEF1EC] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!finished ? (
          <div className="pt-5">
            <div className="flex items-center justify-between text-xs text-[#6C7B75] mb-3 tabular-nums">
              <span>
                Zawhna {step + 1} / {total}
              </span>
              <span>Score: {score}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#EEF1EC] overflow-hidden mb-5">
              <div
                className="h-full bg-[#1B5E4B] transition-transform duration-200 origin-left"
                style={{ transform: `scaleX(${(step + 1) / total})` }}
              />
            </div>

            <p className="text-lg font-semibold text-[#14211D] mb-4">{current.question}</p>

            <div className="space-y-2.5">
              {current.options.map((opt, idx) => {
                const isPicked = selected === idx;
                const isRight = idx === current.answer;
                let style = "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D] hover:bg-[#EEF1EC]";
                if (selected !== null) {
                  if (isRight) {
                    style = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
                  } else if (isPicked && !isRight) {
                    style = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
                  } else {
                    style = "bg-[#F6F7F5] border-[#E6EBE5] text-[#6C7B75]";
                  }
                }
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleChoose(idx)}
                    disabled={selected !== null}
                    className={`w-full min-h-[50px] px-4 rounded-xl border text-left text-base font-medium flex items-center justify-between transition cursor-pointer disabled:cursor-default ${style}`}
                  >
                    <span>{opt}</span>
                    {selected !== null && isRight && <CheckCircle2 className="w-5 h-5 text-[#1B5E4B]" />}
                    {selected !== null && isPicked && !isRight && <XCircle className="w-5 h-5 text-[#B42318]" />}
                  </button>
                );
              })}
            </div>

            {selected !== null && (
              <div className="mt-4 rounded-xl bg-[#F6F7F5] p-3.5 text-sm text-[#35443E]">
                <p className="font-semibold mb-0.5">
                  {selected === current.answer ? "Dik e! Tha lutuk!" : "Dik lo deuh, mahse en rawh:"}
                </p>
                <p>{current.explainMz}</p>
              </div>
            )}

            {selected !== null && (
              <button
                type="button"
                onClick={handleNext}
                className="mt-5 w-full min-h-[50px] rounded-xl bg-[#1B5E4B] text-white font-medium text-base inline-flex items-center justify-center gap-2 hover:bg-[#14493A] cursor-pointer"
              >
                <span>{step + 1 < total ? "A dawtleh" : "Result en rawh"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <div className="pt-6 text-center">
            <p className="text-sm text-[#4E5D57] mb-1">I result</p>
            <p className="text-4xl font-bold text-[#1B5E4B] font-display tabular-nums">
              {score} / {total}
            </p>
            <p className="mt-3 text-base font-semibold text-[#14211D]">
              {score <= 3
                ? "Lesson 1 atanga tan hi i tan a tha ber ang!"
                : score <= 6
                ? "A bul chu i hre tawh e! Lesson 8 atangin kan chhunzawm thei."
                : "I thiam tha hle! Lesson 17 atangin tan la a tha ang."}
            </p>
            <p className="mt-1 text-sm text-[#4E5D57]">
              Tichuan lesson hmasa zawk te pawh engtik lai pawhin i ennawn thei reng.
            </p>
            <div className="mt-6 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLesson(recommended);
                }}
                className="flex-1 min-h-[50px] rounded-xl bg-[#1B5E4B] text-white font-medium text-base hover:bg-[#14493A] cursor-pointer"
              >
                Lesson {recommended} tan nghal rawh
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[50px] px-5 rounded-xl bg-[#EEF1EC] text-[#35443E] font-medium text-base hover:bg-[#E1E6DF] cursor-pointer"
              >
                Kharsak
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

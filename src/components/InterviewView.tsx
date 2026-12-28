import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Mic, Search } from "lucide-react";
import { INTERVIEW_QUESTIONS } from "../data/interviewsData";
import { INTERVIEW_DOS_DONTS } from "../data/tipsData";
import type { CustomInterview, InterviewCategory, InterviewQuestion, LiveReport, UserProgress } from "../types";
import { generateAIContent } from "../utils/aiGenerate";
import { AIGeneratePanel } from "./AIGeneratePanel";
import { AudioButtons } from "./AudioButtons";
import type { AvatarGender } from "./AvatarFace";
import { AvatarPicker } from "./AvatarPicker";
import { CustomInterviewGenerator } from "./CustomInterviewGenerator";
import { LiveVoiceSession } from "./LiveVoiceSession";
import { VoicePracticeBox } from "./VoicePracticeBox";

interface InterviewViewProps {
  progress: UserProgress;
  initialSubTab?: string;
  onTogglePracticed: (id: number) => void;
  onLiveReportReady: (report: LiveReport, source: string) => void;
  onSaveCustomInterview: (interview: CustomInterview) => void;
  onDeleteCustomInterview: (id: string) => void;
}

type InterviewTab = "Custom" | "All" | InterviewCategory | "Tips";

export function InterviewView({
  progress,
  initialSubTab,
  onTogglePracticed,
  onLiveReportReady,
  onSaveCustomInterview,
  onDeleteCustomInterview,
}: InterviewViewProps) {
  const [filter, setFilter] = useState<InterviewTab>(
    initialSubTab === "questions"
      ? "All"
      : initialSubTab === "tips"
      ? "Tips"
      : "Custom"
  );
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(1);
  const [liveInterviewType, setLiveInterviewType] = useState<InterviewCategory>("Job");
  const [liveInterviewStyle, setLiveInterviewStyle] = useState<"practice" | "real">("practice");
  const [avatarGender, setAvatarGender] = useState<AvatarGender>("male");
  const [liveActive, setLiveActive] = useState(false);
  const [activeCustom, setActiveCustom] = useState<CustomInterview | null>(null);
  const [aiQuestions, setAiQuestions] = useState<InterviewQuestion[]>([]);
  const [qGenLoading, setQGenLoading] = useState(false);
  const [qGenError, setQGenError] = useState<string | null>(null);
  const [aiTips, setAiTips] = useState<{ wrong: string; right: string; explainMz: string }[]>([]);
  const [tipGenLoading, setTipGenLoading] = useState(false);
  const [tipGenError, setTipGenError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab === "custom") setFilter("Custom");
    else if (initialSubTab === "questions") setFilter("All");
    else if (initialSubTab === "tips") setFilter("Tips");
  }, [initialSubTab]);

  const allQuestions = [...aiQuestions, ...INTERVIEW_QUESTIONS];

  const handleGenerateQuestions = async ({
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
    setQGenLoading(true);
    setQGenError(null);
    try {
      const data = await generateAIContent<{
        items: { category: string; question: string; answer: string; tipMz: string }[];
      }>({
        contentType: "interview_questions",
        topic: topic || `${filter === "All" ? "Job & College" : filter} interview questions`,
        level,
        quantity,
        previousItems: allQuestions.slice(0, 20).map((q) => q.question),
      });
      const base = 1000 + (Date.now() % 100000);
      const stamped: InterviewQuestion[] = (data.items || []).map((it, i) => ({
        id: base + i,
        category:
          it.category === "Hostel" || it.category === "College" || it.category === "Job"
            ? it.category
            : filter === "Hostel" || filter === "College" || filter === "Job"
            ? filter
            : "Job",
        question: it.question,
        questionMz: "",
        answer: it.answer,
        answerMz: "",
        tipMz: it.tipMz,
      }));
      setAiQuestions((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
      if (stamped[0]) setExpandedId(stamped[0].id);
    } catch (err) {
      setQGenError(err instanceof Error ? err.message : "Could not generate questions.");
    } finally {
      setQGenLoading(false);
    }
  };

  const handleGenerateTips = async ({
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
    setTipGenLoading(true);
    setTipGenError(null);
    try {
      const data = await generateAIContent<{
        items: { wrong: string; right: string; explainMz: string }[];
      }>({
        contentType: "interview_tips",
        topic: topic || "Interview body language, politeness, and common mistakes",
        level,
        quantity,
        previousItems: aiTips.map((t) => t.right),
      });
      setAiTips((prev) => (mode === "more" ? [...(data.items || []), ...prev] : data.items || []));
    } catch (err) {
      setTipGenError(err instanceof Error ? err.message : "Could not generate tips.");
    } finally {
      setTipGenLoading(false);
    }
  };

  const qText = search.trim().toLowerCase();
  const filtered = allQuestions.filter((item) => {
    const isAi = item.id >= 1000;
    const catOk =
      isAi || filter === "All" || filter === "Tips" || filter === "Custom" || item.category === filter;
    const searchOk =
      !qText ||
      item.question.toLowerCase().includes(qText) ||
      item.questionMz.toLowerCase().includes(qText) ||
      item.answer.toLowerCase().includes(qText);
    return catOk && searchOk;
  });

  const handleStartCustomLive = (interview: CustomInterview, gender: AvatarGender) => {
    setAvatarGender(gender);
    setActiveCustom(interview);
    setLiveActive(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-5 animate-soft-enter">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
            Interview Practice
          </h1>
          <p className="text-sm sm:text-base text-[#4E5D57] mt-1">
            Generate a custom live interview for any role, or practice 50 common Hostel, College, and Job questions.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#1B5E4B] tabular-nums whitespace-nowrap">
          Practiced: {progress.practicedInterviews.length} / 50 · Saved: {progress.savedInterviews.length}
        </p>
      </header>

      {/* Live Video Call Stage (Quick or Custom) */}
      {liveActive && (
        <LiveVoiceSession
          mode={activeCustom ? "custom_interview" : "interview"}
          avatarRole="interviewer"
          avatarGender={avatarGender}
          interviewType={liveInterviewType}
          interviewStyle={liveInterviewStyle}
          customInterview={activeCustom ?? undefined}
          title={activeCustom ? activeCustom.title : `${liveInterviewType} Interview`}
          subtitleMz={
            activeCustom
              ? `${activeCustom.personality === "formal" ? "Formal Panel" : "Friendly Mentor"} · ${activeCustom.difficulty} · ${activeCustom.durationMinutes} min`
              : liveInterviewStyle === "real"
              ? "Real Mode — formal, full report at the end"
              : "Practice Mode — friendly coaching & Mizo tips if needed"
          }
          onClose={() => {
            setLiveActive(false);
            setActiveCustom(null);
          }}
          onReportReady={(r) =>
            onLiveReportReady(
              r,
              activeCustom ? `Custom Interview: ${activeCustom.title}` : `${liveInterviewType} Interview`
            )
          }
        />
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
        {[
          { id: "Custom", label: "Custom Generator" },
          { id: "All", label: "All 50 Qs" },
          { id: "Hostel", label: "Hostel (15)" },
          { id: "College", label: "College (17)" },
          { id: "Job", label: "Job (18)" },
          { id: "Tips", label: "Do's & Don'ts" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id as InterviewTab)}
            className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
              filter === t.id
                ? "bg-white text-[#14211D] shadow-xs"
                : "text-[#4E5D57] hover:text-[#14211D]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filter === "Custom" && !liveActive && (
        <CustomInterviewGenerator
          savedInterviews={progress.savedInterviews}
          avatarGender={avatarGender}
          onChangeGender={setAvatarGender}
          onSaveInterview={onSaveCustomInterview}
          onDeleteInterview={onDeleteCustomInterview}
          onStartLiveInterview={handleStartCustomLive}
        />
      )}

      {filter !== "Custom" && !liveActive && (
        <section className="rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1B5E4B] text-white flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#14211D]">
                Quick Live Video Interview
              </h2>
              <p className="text-sm text-[#2D5A4C] mt-0.5">
                Start a face-to-face Hostel, College, or Job interview immediately and get a full score report at the end.
              </p>
            </div>
          </div>

          <AvatarPicker
            role="interviewer"
            gender={avatarGender}
            onChangeGender={setAvatarGender}
          />

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#CFE1D9]">
              {(["Hostel", "College", "Job"] as InterviewCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLiveInterviewType(cat)}
                  className={`px-3.5 min-h-[38px] rounded-lg text-sm font-medium transition cursor-pointer ${
                    liveInterviewType === cat
                      ? "bg-[#1B5E4B] text-white"
                      : "text-[#35443E] hover:bg-[#F6F7F5]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#CFE1D9]">
              <button
                type="button"
                onClick={() => setLiveInterviewStyle("practice")}
                className={`px-3.5 min-h-[38px] rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                  liveInterviewStyle === "practice"
                    ? "bg-[#1B5E4B] text-white"
                    : "text-[#35443E]"
                }`}
              >
                Practice (Friendly)
              </button>
              <button
                type="button"
                onClick={() => setLiveInterviewStyle("real")}
                className={`px-3.5 min-h-[38px] rounded-lg text-sm font-medium transition cursor-pointer whitespace-nowrap ${
                  liveInterviewStyle === "real"
                    ? "bg-[#14211D] text-white"
                    : "text-[#35443E]"
                }`}
              >
                Real (Formal)
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveCustom(null);
                setLiveActive(true);
              }}
              className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              <span>Start Live Interview</span>
            </button>
          </div>
        </section>
      )}

      {filter === "Tips" ? (
        <div className="space-y-4">
          <AIGeneratePanel
            title="AI Generate Interview Tips"
            description="Get fresh Do's, Don'ts & better phrases for any interview type"
            placeholder="e.g. Teacher interview, police recruitment, online Zoom interview..."
            suggestions={["Online interview", "First job", "Scholarship panel", "Body language"]}
            quantityOptions={[3, 5, 8]}
            defaultQuantity={5}
            quantityLabel="Tips"
            loading={tipGenLoading}
            error={tipGenError}
            hasGenerated={aiTips.length > 0}
            onGenerate={handleGenerateTips}
            onClear={() => setAiTips([])}
          />
          {aiTips.length > 0 && (
            <section className="rounded-3xl bg-white border border-[#CFE1D9] p-6 space-y-3">
              <h2 className="text-lg font-semibold text-[#1B5E4B]">
                AI Interview Tips ({aiTips.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {aiTips.map((t) => (
                  <div key={t.right} className="rounded-2xl bg-[#F6F7F5] p-4 space-y-1">
                    <p className="text-xs text-[#B42318] line-through">Avoid: {t.wrong}</p>
                    <p className="text-sm font-bold text-[#1B5E4B]">Say / Do: {t.right}</p>
                    <p className="text-xs text-[#4E5D57]">{t.explainMz}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
              <h2 className="text-lg font-semibold text-[#1B5E4B] mb-4">
                Interview Do&apos;s
              </h2>
              <ul className="space-y-3.5">
                {INTERVIEW_DOS_DONTS.dos.map((d) => (
                  <li key={d.en} className="pb-3 border-b border-[#EEF1EC] last:border-0 last:pb-0">
                    <p className="text-base font-semibold text-[#14211D]">{d.en}</p>
                    <p className="text-sm text-[#4E5D57] mt-0.5">{d.mz}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
              <h2 className="text-lg font-semibold text-[#B42318] mb-4">
                Interview Don&apos;ts
              </h2>
              <ul className="space-y-3.5">
                {INTERVIEW_DOS_DONTS.donts.map((d) => (
                  <li key={d.en} className="pb-3 border-b border-[#EEF1EC] last:border-0 last:pb-0">
                    <p className="text-base font-semibold text-[#14211D]">{d.en}</p>
                    <p className="text-sm text-[#4E5D57] mt-0.5">{d.mz}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      ) : filter !== "Custom" ? (
        <div className="space-y-4">
          <AIGeneratePanel
            title="AI Generate Interview Questions"
            description="Add fresh Q&A pairs for any job, college, exam, or difficulty"
            placeholder="e.g. Nurse job, BCA admission, SSC viva, scholarship, visa..."
            suggestions={["Teacher job", "Nursing interview", "Scholarship", "Army / Police"]}
            quantityOptions={[3, 5, 8]}
            defaultQuantity={5}
            quantityLabel="Qs"
            loading={qGenLoading}
            error={qGenError}
            hasGenerated={aiQuestions.length > 0}
            onGenerate={handleGenerateQuestions}
            onClear={() => setAiQuestions([])}
          />
          {/* Search box */}
          <div className="relative max-w-md">
            <Search className="w-4.5 h-4.5 text-[#6C7B75] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions (e.g. strength, hostel)..."
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-[#DFE4DE] bg-white text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
          </div>

          <div className="space-y-3">
            {filtered.map((item) => {
              const open = expandedId === item.id;
              const practiced = progress.practicedInterviews.includes(item.id);
              return (
                <article
                  key={item.id}
                  className="rounded-2xl bg-white border border-[#DFE4DE] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : item.id)}
                    className="w-full p-5 text-left flex items-start justify-between gap-4 hover:bg-[#F6F7F5] transition cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#6C7B75] mb-1 tabular-nums">
                        <span>
                          {item.id >= 1000 ? "AI Q" : `Q${item.id}`} · {item.category}
                        </span>
                        {practiced && (
                          <span className="inline-flex items-center gap-1 text-[#1B5E4B] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Done
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg font-semibold text-[#14211D]">
                        {item.question}
                      </h2>
                    </div>
                    {open ? (
                      <ChevronUp className="w-5 h-5 text-[#4E5D57] shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#4E5D57] shrink-0 mt-1" />
                    )}
                  </button>

                  {open && (
                    <div className="px-5 pb-5 pt-2 border-t border-[#EEF1EC] space-y-4">
                      <div>
                        <p className="text-xs font-medium text-[#6C7B75] mb-2">
                          Listen to question:
                        </p>
                        <AudioButtons text={item.question} compact label="Question" />
                      </div>

                      <div className="rounded-2xl bg-[#F6F7F5] p-4 space-y-2">
                        <p className="text-xs font-semibold text-[#1B5E4B]">
                          Sample Answer:
                        </p>
                        <p className="text-base font-medium text-[#14211D] leading-relaxed">
                          {item.answer}
                        </p>
                        <div className="pt-1">
                          <AudioButtons text={item.answer} compact label="Answer" />
                        </div>
                      </div>

                      <p className="text-sm text-[#35443E]">
                        <strong className="font-semibold text-[#14211D]">Tip (Mizo):</strong>{" "}
                        {item.tipMz}
                      </p>

                      <VoicePracticeBox
                        targetText={item.answer}
                        titleMz="Speak this answer aloud to practice"
                      />

                      <button
                        type="button"
                        onClick={() => onTogglePracticed(item.id)}
                        className={`min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                          practiced
                            ? "bg-[#E8F2EE] text-[#14493A]"
                            : "bg-[#1B5E4B] text-white hover:bg-[#14493A]"
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{practiced ? "Marked as Practiced" : "Mark as Practiced"}</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

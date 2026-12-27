import { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Mic, Search } from "lucide-react";
import { INTERVIEW_QUESTIONS } from "../data/interviewsData";
import { INTERVIEW_DOS_DONTS } from "../data/tipsData";
import type { InterviewCategory, LiveReport, UserProgress } from "../types";
import { AudioButtons } from "./AudioButtons";
import type { AvatarGender } from "./AvatarFace";
import { AvatarPicker } from "./AvatarPicker";
import { LiveVoiceSession } from "./LiveVoiceSession";
import { VoicePracticeBox } from "./VoicePracticeBox";

interface InterviewViewProps {
  progress: UserProgress;
  onTogglePracticed: (id: number) => void;
  onLiveReportReady: (report: LiveReport, source: string) => void;
}

export function InterviewView({ progress, onTogglePracticed, onLiveReportReady }: InterviewViewProps) {
  const [filter, setFilter] = useState<"All" | InterviewCategory | "Tips">("All");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(1);
  const [liveInterviewType, setLiveInterviewType] = useState<InterviewCategory>("Job");
  const [liveInterviewStyle, setLiveInterviewStyle] = useState<"practice" | "real">("practice");
  const [avatarGender, setAvatarGender] = useState<AvatarGender>("male");
  const [liveActive, setLiveActive] = useState(false);

  const qText = search.trim().toLowerCase();
  const filtered = INTERVIEW_QUESTIONS.filter((item) => {
    const catOk = filter === "All" || filter === "Tips" || item.category === filter;
    const searchOk =
      !qText ||
      item.question.toLowerCase().includes(qText) ||
      item.questionMz.toLowerCase().includes(qText) ||
      item.answer.toLowerCase().includes(qText);
    return catOk && searchOk;
  });

  return (
    <div className="space-y-5 animate-soft-enter">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
            Interview Questions 50
          </h1>
          <p className="text-sm sm:text-base text-[#4E5D57] mt-1">
            Hostel, College, leh Job interview zawhna pawimawh 50 — chhanna tha leh Mizo hrilhfiahna nen.
          </p>
        </div>
        <p className="text-sm font-semibold text-[#1B5E4B] tabular-nums whitespace-nowrap">
          Zir tawh: {progress.practicedInterviews.length} / 50
        </p>
      </header>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
        {[
          { id: "All", label: "Zawng zawng (50)" },
          { id: "Hostel", label: "Hostel (15)" },
          { id: "College", label: "College (17)" },
          { id: "Job", label: "Job (18)" },
          { id: "Tips", label: "Do & Don't" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id as typeof filter)}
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

      {/* Real Live Voice Interview Launcher */}
      {liveActive ? (
        <LiveVoiceSession
          mode="interview"
          avatarRole="interviewer"
          avatarGender={avatarGender}
          interviewType={liveInterviewType}
          interviewStyle={liveInterviewStyle}
          title={`${liveInterviewType} Interview`}
          subtitleMz={
            liveInterviewStyle === "real"
              ? "Real Interview Mode — formal leh serious, tawpah mark report"
              : "Practice Mode — friendly, zawhna tin zawhah a siamtha ang che"
          }
          onClose={() => setLiveActive(false)}
          onReportReady={(r) => onLiveReportReady(r, `${liveInterviewType} Interview`)}
        />
      ) : (
        <section className="rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#1B5E4B] text-white flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#14211D]">
                Live Video Interview (AI hmaichhan interview)
              </h2>
              <p className="text-sm text-[#2D5A4C] mt-0.5">
                Interviewer avatar, type leh mode thlang la, video call ang tak takin interview rawh. Tawpah full report a pe ang.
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
              onClick={() => setLiveActive(true)}
              className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              <span>Start Live Interview</span>
            </button>
          </div>
        </section>
      )}

      {filter === "Tips" ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
            <h2 className="text-lg font-semibold text-[#1B5E4B] mb-4">
              Interview tih tur (Do&apos;s)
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
              Interview tih loh tur (Don&apos;ts)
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
      ) : (
        <div className="space-y-4">
          {/* Search box */}
          <div className="relative max-w-md">
            <Search className="w-4.5 h-4.5 text-[#6C7B75] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Zawhna zawng rawh (e.g. strength, hostel)..."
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
                          Q{item.id} · {item.category}
                        </span>
                        {practiced && (
                          <span className="inline-flex items-center gap-1 text-[#1B5E4B] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Zir tawh
                          </span>
                        )}
                      </div>
                      <h2 className="text-base sm:text-lg font-semibold text-[#14211D]">
                        {item.question}
                      </h2>
                      <p className="text-sm text-[#4E5D57] mt-0.5">{item.questionMz}</p>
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
                          Zawhna ngaithla:
                        </p>
                        <AudioButtons text={item.question} compact label="Zawhna" />
                      </div>

                      <div className="rounded-2xl bg-[#F6F7F5] p-4 space-y-2">
                        <p className="text-xs font-semibold text-[#1B5E4B]">
                          Chhanna tha (Sample Answer):
                        </p>
                        <p className="text-base font-medium text-[#14211D] leading-relaxed">
                          {item.answer}
                        </p>
                        <p className="text-sm text-[#4E5D57] leading-relaxed">
                          {item.answerMz}
                        </p>
                        <div className="pt-1">
                          <AudioButtons text={item.answer} compact label="Chhanna" />
                        </div>
                      </div>

                      <p className="text-sm text-[#35443E]">
                        <strong className="font-semibold text-[#14211D]">Tip:</strong>{" "}
                        {item.tipMz}
                      </p>

                      <VoicePracticeBox
                        targetText={item.answer}
                        titleMz="Chhanna hi i aw-in sawi chhin rawh"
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
                        <span>
                          {practiced ? "Zir tawh tih paih" : "Ka zir zo e tiin chhinchhiah"}
                        </span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

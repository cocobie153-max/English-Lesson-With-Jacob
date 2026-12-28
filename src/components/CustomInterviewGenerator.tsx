import { useRef, useState } from "react";
import {
  Bookmark,
  BookmarkCheck,
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  Mic,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import type { CustomInterview } from "../types";
import { fetchAIWithResilience } from "../utils/aiClient";
import { getOfflineCustomInterviewFallback } from "../data/offlineBank";
import { speakText } from "../utils/speech";
import type { AvatarGender } from "./AvatarFace";
import { AvatarPicker } from "./AvatarPicker";

interface CustomInterviewGeneratorProps {
  savedInterviews: CustomInterview[];
  avatarGender: AvatarGender;
  onChangeGender: (g: AvatarGender) => void;
  onSaveInterview: (interview: CustomInterview) => void;
  onDeleteInterview: (id: string) => void;
  onStartLiveInterview: (interview: CustomInterview, gender: AvatarGender) => void;
}

const INTERVIEW_PRESETS = [
  "Job Interview",
  "College Admission",
  "Hostel Admission",
  "Viva Voce Exam",
  "Scholarship Interview",
  "Visa Interview",
  "Army / Police Recruitment",
  "Competitive Exam (MPSC/SSC)",
];

async function compressImageFile(file: File): Promise<{ base64: string; mimeType: string; preview: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas failed"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        resolve({
          base64: dataUrl.split(",")[1] || "",
          mimeType: "image/jpeg",
          preview: dataUrl,
        });
      };
      img.onerror = () => reject(new Error("Image load failed"));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("File read failed"));
    reader.readAsDataURL(file);
  });
}

export function CustomInterviewGenerator({
  savedInterviews,
  avatarGender,
  onChangeGender,
  onSaveInterview,
  onDeleteInterview,
  onStartLiveInterview,
}: CustomInterviewGeneratorProps) {
  const [interviewType, setInterviewType] = useState("Job Interview");
  const [jobRole, setJobRole] = useState("");
  const [organization, setOrganization] = useState("");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<"Beginner" | "Intermediate" | "Advanced">("Intermediate");
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [personality, setPersonality] = useState<"auto" | "formal" | "friendly">("auto");

  const [docMode, setDocMode] = useState<"photo" | "text">("photo");
  const [docText, setDocText] = useState("");
  const [docImage, setDocImage] = useState<{ base64: string; mimeType: string; preview: string; name: string } | null>(null);

  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [current, setCurrent] = useState<CustomInterview | null>(null);
  const [openQIndex, setOpenQIndex] = useState<number | null>(0);
  const [showSavedList, setShowSavedList] = useState(true);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleFilePick = async (file?: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageFile(file);
      setDocImage({ ...compressed, name: file.name || "document.jpg" });
    } catch {
      setErrorMsg("Could not read this image. Please try another photo.");
    }
  };

  const generateInterview = async (opts?: {
    override?: CustomInterview;
    avoidPrevious?: boolean;
  }) => {
    setGenerating(true);
    setErrorMsg(null);
    const src = opts?.override;

    try {
      const payload = {
        interviewType: src ? src.interviewType : interviewType,
        jobRole: src ? src.jobRole : jobRole,
        organization: src ? src.organization : organization,
        topic: src ? src.topic : topic,
        difficulty: src ? src.difficulty : difficulty,
        durationMinutes: src ? src.durationMinutes : durationMinutes,
        personality: src ? src.personality : personality,
        documentText: src ? src.documentSummary || "" : docMode === "text" ? docText : "",
        imageBase64: !src && docMode === "photo" ? docImage?.base64 || "" : "",
        mimeType: !src && docMode === "photo" ? docImage?.mimeType || "image/jpeg" : "image/jpeg",
        previousQuestions: opts?.avoidPrevious
          ? (src?.questions || current?.questions || []).map((q) => q.q)
          : [],
      };

      const data = await fetchAIWithResilience<Record<string, unknown>>({
        endpoint: "/api/generate-custom-interview",
        body: payload,
        cacheNamespace: "custom_interview",
        cacheKeyData: {
          interviewType: payload.interviewType,
          jobRole: payload.jobRole,
          organization: payload.organization,
          topic: payload.topic,
          difficulty: payload.difficulty,
          durationMinutes: payload.durationMinutes,
          personality: payload.personality,
          documentText: payload.documentText.slice(0, 400),
          hasImage: Boolean(payload.imageBase64),
          avoidPrevious: Boolean(opts?.avoidPrevious),
        },
        bypassCache: Boolean(opts?.avoidPrevious || payload.imageBase64),
        fallback: () =>
          getOfflineCustomInterviewFallback({
            interviewType: payload.interviewType,
            jobRole: payload.jobRole,
            organization: payload.organization,
            topic: payload.topic,
            difficulty: payload.difficulty,
            durationMinutes: payload.durationMinutes,
            personality: payload.personality,
            previousQuestions: payload.previousQuestions,
          }),
      });

      const generated: CustomInterview = {
        id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: (typeof data.title === "string" && data.title) || `${payload.interviewType}`,
        interviewType: payload.interviewType,
        jobRole: payload.jobRole,
        organization: payload.organization,
        topic: payload.topic,
        difficulty: payload.difficulty,
        durationMinutes: payload.durationMinutes,
        personality: data.personality === "friendly" ? "friendly" : "formal",
        interviewerRole:
          (typeof data.interviewerRole === "string" && data.interviewerRole) || "Interviewer",
        greeting:
          (typeof data.greeting === "string" && data.greeting) ||
          "Good morning Jacob, please take your seat.",
        summaryNote: typeof data.summaryNote === "string" ? data.summaryNote : "",
        documentSummary:
          (typeof data.documentSummary === "string" && data.documentSummary) ||
          (src?.documentSummary ?? undefined),
        questions: Array.isArray(data.questions) ? (data.questions as CustomInterview["questions"]) : [],
        createdAt: Date.now(),
      };
      setCurrent(generated);
      setOpenQIndex(0);
    } catch {
      const fb = getOfflineCustomInterviewFallback({
        interviewType: src ? src.interviewType : interviewType,
        jobRole: src ? src.jobRole : jobRole,
        organization: src ? src.organization : organization,
        topic: src ? src.topic : topic,
        difficulty: src ? src.difficulty : difficulty,
        durationMinutes: src ? src.durationMinutes : durationMinutes,
        personality: src ? src.personality : personality,
      });
      setCurrent({
        id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: fb.title,
        interviewType: src ? src.interviewType : interviewType,
        jobRole: src ? src.jobRole : jobRole,
        organization: src ? src.organization : organization,
        topic: src ? src.topic : topic,
        difficulty: src ? src.difficulty : difficulty,
        durationMinutes: src ? src.durationMinutes : durationMinutes,
        personality: fb.personality === "friendly" ? "friendly" : "formal",
        interviewerRole: fb.interviewerRole,
        greeting: fb.greeting,
        summaryNote: fb.summaryNote,
        questions: fb.questions,
        createdAt: Date.now(),
      });
      setOpenQIndex(0);
    } finally {
      setGenerating(false);
    }
  };

  const isSaved = current
    ? savedInterviews.some(
        (s) => s.id === current.id || (s.title === current.title && s.questions[0]?.q === current.questions[0]?.q)
      )
    : false;

  return (
    <div className="space-y-6">
      {/* Generator Form */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1B5E4B] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#14211D]">
              Custom Live Interview Generator
            </h2>
            <p className="text-sm text-[#4E5D57] mt-0.5">
              Create a realistic face-to-face voice interview for any job, college, exam, visa, or recruitment. Upload a job ad, syllabus, or resume for tailored questions.{" "}
              <span className="text-[#1B5E4B]">(Eng pawh interview chhina theih)</span>
            </p>
          </div>
        </div>

        {/* Preset Type Chips */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-[#35443E] uppercase tracking-wide">
            Interview Type
          </label>
          <div className="flex flex-wrap gap-2">
            {INTERVIEW_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setInterviewType(preset)}
                className={`px-3.5 min-h-[38px] rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer ${
                  interviewType === preset
                    ? "bg-[#1B5E4B] text-white"
                    : "bg-[#EEF1EC] text-[#35443E] hover:bg-[#E1E6DF]"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={interviewType}
            onChange={(e) => setInterviewType(e.target.value)}
            placeholder="Or type any custom interview type..."
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
          />
        </div>

        {/* Role, Organization, Topic */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="ci-role" className="text-xs font-semibold text-[#35443E]">
              Job Role / Course / Post
            </label>
            <input
              id="ci-role"
              type="text"
              value={jobRole}
              onChange={(e) => setJobRole(e.target.value)}
              placeholder="e.g. Staff Nurse, B.A., SI, Teacher"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ci-org" className="text-xs font-semibold text-[#35443E]">
              Company / Institution
            </label>
            <input
              id="ci-org"
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="e.g. Mizoram Univ., Civil Hospital, SBI"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <label htmlFor="ci-topic" className="text-xs font-semibold text-[#35443E]">
              Topic / Focus Area
            </label>
            <input
              id="ci-topic"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Leadership, Current Affairs, Ethics"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
          </div>
        </div>

        {/* Difficulty, Duration, Personality */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#35443E]">Difficulty Level</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#EEF1EC] rounded-xl">
              {(["Beginner", "Intermediate", "Advanced"] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition ${
                    difficulty === lvl ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#35443E]">Duration</label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-[#EEF1EC] rounded-xl">
              {[5, 10, 15, 20].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDurationMinutes(m)}
                  className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition tabular-nums ${
                    durationMinutes === m ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#35443E]">Interviewer Personality</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#EEF1EC] rounded-xl">
              {[
                { id: "auto", label: "Auto" },
                { id: "formal", label: "Formal" },
                { id: "friendly", label: "Friendly" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPersonality(p.id as typeof personality)}
                  className={`min-h-[38px] rounded-lg text-xs font-medium cursor-pointer transition ${
                    personality === p.id ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Optional Document Upload (Job Ad / Notice / Syllabus / Resume) */}
        <div className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#14211D] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#1B5E4B]" />
                <span>Add Document (Optional)</span>
              </p>
              <p className="text-xs text-[#4E5D57]">
                Job advertisement, admission notice, syllabus, or resume — photo or text.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-white rounded-xl border border-[#DFE4DE]">
              <button
                type="button"
                onClick={() => setDocMode("photo")}
                className={`px-3 min-h-[34px] rounded-lg text-xs font-medium cursor-pointer ${
                  docMode === "photo" ? "bg-[#1B5E4B] text-white" : "text-[#4E5D57]"
                }`}
              >
                Photo
              </button>
              <button
                type="button"
                onClick={() => setDocMode("text")}
                className={`px-3 min-h-[34px] rounded-lg text-xs font-medium cursor-pointer ${
                  docMode === "text" ? "bg-[#1B5E4B] text-white" : "text-[#4E5D57]"
                }`}
              >
                Paste Text
              </button>
            </div>
          </div>

          {docMode === "photo" ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl bg-white border border-[#DFE4DE] text-xs font-semibold text-[#14211D] inline-flex items-center gap-1.5 hover:bg-[#E8F2EE] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#1B5E4B]" />
                <span>Take Photo</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl bg-white border border-[#DFE4DE] text-xs font-semibold text-[#14211D] inline-flex items-center gap-1.5 hover:bg-[#E8F2EE] cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#1B5E4B]" />
                <span>Upload Image</span>
              </button>
              {docImage && (
                <div className="flex items-center gap-2 rounded-xl bg-white border border-[#CFE1D9] pl-2 pr-2.5 py-1.5">
                  <img
                    src={docImage.preview}
                    alt="Uploaded document preview"
                    className="w-8 h-8 rounded-md object-cover"
                  />
                  <span className="text-xs font-medium text-[#14211D] max-w-[140px] truncate">
                    {docImage.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDocImage(null)}
                    className="text-[#6C7B75] hover:text-[#B42318] cursor-pointer"
                    aria-label="Remove uploaded image"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <textarea
              value={docText}
              onChange={(e) => setDocText(e.target.value)}
              rows={4}
              placeholder="Paste job advertisement, admission notice, syllabus topics, or resume summary here..."
              className="w-full p-3 rounded-xl border border-[#DFE4DE] bg-white text-sm text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
          )}
        </div>

        {/* Avatar Gender Picker */}
        <AvatarPicker role="interviewer" gender={avatarGender} onChangeGender={onChangeGender} />

        {errorMsg && (
          <div className="rounded-xl bg-[#FEE4E2] border border-[#FECACA] px-4 py-3 text-sm text-[#7A271A]">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          disabled={generating}
          onClick={() => generateInterview()}
          className="min-h-[50px] px-6 rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Sparkles className="w-5 h-5" />
          )}
          <span>{generating ? "Generating Custom Interview..." : "Generate Custom Interview"}</span>
        </button>
      </section>

      {/* Generated Interview Preview */}
      {current && (
        <section className="rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#14493A]">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#CFE1D9]">
                  {current.personality === "formal" ? "Formal Panel" : "Friendly Mentor"}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#CFE1D9]">
                  {current.difficulty}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-[#CFE1D9] inline-flex items-center gap-1 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {current.durationMinutes} min · {current.questions.length} Qs
                </span>
              </div>
              <h3 className="text-xl font-bold text-[#14211D]">{current.title}</h3>
              <p className="text-sm text-[#2D5A4C]">
                <strong>Interviewer:</strong> {current.interviewerRole}
              </p>
              {current.summaryNote && (
                <p className="text-sm text-[#35443E]">{current.summaryNote}</p>
              )}
            </div>
          </div>

          {current.documentSummary && (
            <div className="rounded-2xl bg-white/85 border border-[#CFE1D9] p-3.5 text-xs text-[#35443E]">
              <strong className="text-[#14211D]">Document Summary:</strong>{" "}
              {current.documentSummary}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStartLiveInterview(current, avatarGender)}
              className="min-h-[48px] px-5 rounded-xl bg-[#1B5E4B] hover:bg-[#14493A] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition"
            >
              <Mic className="w-4.5 h-4.5" />
              <span>Start Live Video Interview</span>
            </button>

            <button
              type="button"
              onClick={() => onSaveInterview(current)}
              disabled={isSaved}
              className={`min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 border transition cursor-pointer disabled:cursor-default ${
                isSaved
                  ? "bg-white text-[#1B5E4B] border-[#1B5E4B]/40"
                  : "bg-white text-[#14211D] border-[#CFE1D9] hover:bg-[#F6F7F5]"
              }`}
            >
              {isSaved ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              <span>{isSaved ? "Saved" : "Save Interview"}</span>
            </button>

            <button
              type="button"
              disabled={generating}
              onClick={() => generateInterview({ override: current, avoidPrevious: true })}
              className="min-h-[48px] px-4 rounded-xl bg-white border border-[#CFE1D9] text-[#14211D] hover:bg-[#F6F7F5] text-sm font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${generating ? "animate-spin" : ""}`} />
              <span>New Questions</span>
            </button>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#14493A] uppercase tracking-wide">
              Prepared Questions (Preview &amp; Study)
            </p>
            {current.questions.map((item, idx) => {
              const open = openQIndex === idx;
              return (
                <article
                  key={`${item.q}-${idx}`}
                  className="rounded-2xl bg-white border border-[#CFE1D9] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenQIndex(open ? null : idx)}
                    className="w-full p-4 text-left flex items-start justify-between gap-3 hover:bg-[#F6F7F5] cursor-pointer"
                  >
                    <div>
                      <p className="text-xs text-[#6C7B75] font-medium">
                        Q{idx + 1} · {item.focus}
                      </p>
                      <p className="text-sm sm:text-base font-semibold text-[#14211D] mt-0.5">
                        {item.q}
                      </p>
                    </div>
                    {open ? (
                      <ChevronUp className="w-4.5 h-4.5 text-[#4E5D57] shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-4.5 h-4.5 text-[#4E5D57] shrink-0 mt-1" />
                    )}
                  </button>
                  {open && (
                    <div className="px-4 pb-4 pt-2 border-t border-[#EEF1EC] space-y-2.5">
                      <button
                        type="button"
                        onClick={() => speakText(item.q, false)}
                        className="text-xs font-semibold text-[#1B5E4B] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Listen to question</span>
                      </button>
                      <div className="rounded-xl bg-[#F6F7F5] p-3 text-sm text-[#14211D]">
                        <p className="text-xs font-semibold text-[#1B5E4B] mb-1">Sample Answer:</p>
                        <p>{item.sampleAnswer}</p>
                      </div>
                      <p className="text-xs text-[#4E5D57]">
                        <strong className="text-[#14211D]">Mizo Tip:</strong> {item.tipMz}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Saved Custom Interviews */}
      {savedInterviews.length > 0 && (
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-3">
          <button
            type="button"
            onClick={() => setShowSavedList((v) => !v)}
            className="w-full flex items-center justify-between gap-2 cursor-pointer"
          >
            <h3 className="text-lg font-bold text-[#14211D]">
              Saved Custom Interviews ({savedInterviews.length})
            </h3>
            {showSavedList ? (
              <ChevronUp className="w-5 h-5 text-[#4E5D57]" />
            ) : (
              <ChevronDown className="w-5 h-5 text-[#4E5D57]" />
            )}
          </button>

          {showSavedList && (
            <div className="space-y-3 pt-1">
              {savedInterviews.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-[#F6F7F5] border border-[#E6EBE5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-[#6C7B75]">
                      {item.interviewType} · {item.personality === "formal" ? "Formal" : "Friendly"} ·{" "}
                      {item.difficulty} · {item.durationMinutes} min · {item.questions.length} Qs
                    </p>
                    <h4 className="text-base font-semibold text-[#14211D] truncate">
                      {item.title}
                    </h4>
                    {item.organization && (
                      <p className="text-xs text-[#4E5D57] truncate">{item.organization}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onStartLiveInterview(item, avatarGender)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#1B5E4B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Repeat</span>
                    </button>
                    <button
                      type="button"
                      disabled={generating}
                      onClick={() => generateInterview({ override: item, avoidPrevious: true })}
                      className="min-h-[40px] px-3 rounded-xl bg-white border border-[#DFE4DE] text-[#14211D] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>New Qs</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrent(item)}
                      className="min-h-[40px] px-3 rounded-xl bg-white border border-[#DFE4DE] text-[#14211D] text-xs font-medium cursor-pointer"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteInterview(item.id)}
                      className="min-h-[40px] w-10 rounded-xl bg-white border border-[#DFE4DE] text-[#6C7B75] hover:text-[#B42318] inline-flex items-center justify-center cursor-pointer"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

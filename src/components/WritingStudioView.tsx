import { useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Loader2,
  XCircle,
} from "lucide-react";
import {
  ESSAY_TOPICS,
  FORMAL_INFORMAL_PAIRS,
  PARAGRAPH_TOPICS,
  SENTENCE_WRITE_PROMPTS,
  SPELLING_DRILLS,
} from "../data/writingData";
import type { DiaryEntry, MistakeCategory, WritingModeResult } from "../types";
import { getTodayKey } from "../utils/storage";
import { AudioButtons } from "./AudioButtons";

interface WritingStudioViewProps {
  initialSubTab?: string;
  diaryEntries: DiaryEntry[];
  onSaveDiary: (entry: DiaryEntry) => void;
  onRecordMistakes: (
    mistakes: {
      category: MistakeCategory;
      wrong: string;
      right: string;
      explainMz: string;
      source: string;
    }[],
    skill: "writing" | "spelling",
    scorePct: number
  ) => void;
}

type StudioTab =
  | "sentence"
  | "paragraph"
  | "application"
  | "essay"
  | "diary"
  | "spelling"
  | "formal";

async function callWritingCheck(payload: {
  mode: "sentence" | "paragraph" | "diary" | "spelling" | "application";
  text: string;
  prompt?: string;
  words?: string[];
}): Promise<WritingModeResult> {
  const res = await fetch("/api/check-writing-mode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Check a theih loh. Bei leh rawh.");
  return data as WritingModeResult;
}

export function WritingStudioView({
  initialSubTab,
  diaryEntries,
  onSaveDiary,
  onRecordMistakes,
}: WritingStudioViewProps) {
  const validTabs: StudioTab[] = [
    "sentence",
    "paragraph",
    "application",
    "essay",
    "diary",
    "spelling",
    "formal",
  ];
  const [tab, setTab] = useState<StudioTab>(
    validTabs.includes(initialSubTab as StudioTab)
      ? (initialSubTab as StudioTab)
      : "sentence"
  );

  return (
    <div className="space-y-5 animate-soft-enter">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
          Writing Studio
        </h1>
        <p className="text-sm sm:text-base text-[#4E5D57] mt-1">
          Sentence, Paragraph, Application, Essay (20), Daily Diary, Spelling, leh Formal vs Informal ziak dan.
        </p>
      </header>

      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
        {[
          { id: "sentence", label: "Sentence" },
          { id: "paragraph", label: "Paragraph" },
          { id: "application", label: "Application" },
          { id: "essay", label: "Essay (20)" },
          { id: "diary", label: "Daily Diary" },
          { id: "spelling", label: "Spelling" },
          { id: "formal", label: "Formal / Informal" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as StudioTab)}
            className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
              tab === t.id
                ? "bg-white text-[#14211D] shadow-xs"
                : "text-[#4E5D57] hover:text-[#14211D]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "sentence" && <SentenceWriteSection onRecordMistakes={onRecordMistakes} />}
      {tab === "paragraph" && <ParagraphSection onRecordMistakes={onRecordMistakes} />}
      {tab === "application" && <ApplicationSection onRecordMistakes={onRecordMistakes} />}
      {tab === "essay" && <EssaySection />}
      {tab === "diary" && (
        <DiarySection
          diaryEntries={diaryEntries}
          onSaveDiary={onSaveDiary}
          onRecordMistakes={onRecordMistakes}
        />
      )}
      {tab === "spelling" && <SpellingSection onRecordMistakes={onRecordMistakes} />}
      {tab === "formal" && <FormalInformalSection />}
    </div>
  );
}

function ResultBox({ result }: { result: WritingModeResult }) {
  return (
    <div className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#1B5E4B]">
            Score: {result.score}/10 · {result.isGood ? "Tha lutuk!" : "Siamtha hret ang"}
          </p>
          <p className="text-base sm:text-lg font-bold text-[#14211D] mt-1 whitespace-pre-wrap">
            {result.corrected}
          </p>
          <p className="text-sm text-[#4E5D57] mt-1">{result.mizoTranslation}</p>
        </div>
        <AudioButtons text={result.corrected} compact />
      </div>

      <p className="text-sm text-[#35443E] pt-3 border-t border-[#E6EBE5]">
        {result.overallMizoFeedback}
      </p>

      {result.mistakes.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#14211D]">Tihsual siamthatna:</p>
          {result.mistakes.map((m, i) => (
            <div key={i} className="rounded-xl bg-white p-3.5 border border-[#E6EBE5]">
              <p className="text-xs text-[#B42318] line-through">{m.wrong}</p>
              <p className="text-sm font-semibold text-[#1B5E4B]">{m.right}</p>
              <p className="text-xs text-[#4E5D57] mt-0.5">{m.mizoExplanation}</p>
            </div>
          ))}
        </div>
      )}

      {result.tipsMz.length > 0 && (
        <ul className="space-y-1 text-xs text-[#2D5A4C] bg-[#E8F2EE] rounded-xl p-3 list-disc pl-6">
          {result.tipsMz.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function mapMistakes(
  result: WritingModeResult,
  source: string,
  defaultCat: MistakeCategory
) {
  return result.mistakes.map((m) => ({
    category:
      m.category.toLowerCase().includes("spell")
        ? ("spelling" as MistakeCategory)
        : m.category.toLowerCase().includes("vocab")
        ? ("vocabulary" as MistakeCategory)
        : defaultCat,
    wrong: m.wrong,
    right: m.right,
    explainMz: m.mizoExplanation,
    source,
  }));
}

function SentenceWriteSection({
  onRecordMistakes,
}: {
  onRecordMistakes: WritingStudioViewProps["onRecordMistakes"];
}) {
  const [idx, setIdx] = useState(0);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WritingModeResult | null>(null);
  const prompt = SENTENCE_WRITE_PROMPTS[idx];

  const handleCheck = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await callWritingCheck({
        mode: "sentence",
        text: input.trim(),
        words: prompt.words,
      });
      setResult(r);
      onRecordMistakes(mapMistakes(r, "Sentence Writing", "grammar"), "writing", r.score * 10);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs text-[#6C7B75] tabular-nums">
        <span>Sentence Writing · {idx + 1} / {SENTENCE_WRITE_PROMPTS.length}</span>
        <button
          type="button"
          onClick={() => {
            setIdx((i) => (i + 1) % SENTENCE_WRITE_PROMPTS.length);
            setInput("");
            setResult(null);
            setError(null);
          }}
          className="text-[#1B5E4B] font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          <span>Dawtleh</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div>
        <p className="text-sm font-medium text-[#4E5D57]">
          Heng thu te hmang hian sentence dik ziak chhuak rawh:
        </p>
        <p className="text-base font-bold text-[#14211D] mt-1">
          Mizo: &ldquo;{prompt.hintMz}&rdquo;
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {prompt.words.map((w) => (
          <button
            key={w}
            type="button"
            onClick={() => setInput((prev) => `${prev}${prev ? " " : ""}${w}`)}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#E8F2EE] border border-[#CFE1D9] text-sm font-semibold text-[#14493A] hover:bg-[#D4EAE1] cursor-pointer"
          >
            {w}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Sentence ziak rawh (or tap words above)..."
        className="w-full min-h-[50px] px-4 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-base text-[#14211D]"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCheck}
          disabled={loading || !input.trim()}
          className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Check &amp; Explain</span>
        </button>
        <button
          type="button"
          onClick={() => setInput(prompt.sampleEn)}
          className="min-h-[46px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium cursor-pointer"
        >
          Sample en rawh
        </button>
      </div>

      {error && <p className="text-sm text-[#B42318]">{error}</p>}
      {result && <ResultBox result={result} />}
    </section>
  );
}

function ParagraphSection({
  onRecordMistakes,
}: {
  onRecordMistakes: WritingStudioViewProps["onRecordMistakes"];
}) {
  const [topicId, setTopicId] = useState(PARAGRAPH_TOPICS[0].id);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WritingModeResult | null>(null);

  const topic = PARAGRAPH_TOPICS.find((t) => t.id === topicId) || PARAGRAPH_TOPICS[0];
  const sentenceCount = text.split(/[.!?]+/).filter((s) => s.trim().length > 2).length;

  const handleCheck = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await callWritingCheck({
        mode: "paragraph",
        text: text.trim(),
        prompt: topic.title,
      });
      setResult(r);
      onRecordMistakes(mapMistakes(r, "Paragraph Writing", "grammar"), "writing", r.score * 10);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 max-w-3xl space-y-4">
      <div>
        <h2 className="text-xl font-bold text-[#14211D]">Paragraph Writing (Sentence 5)</h2>
        <p className="text-sm text-[#4E5D57] mt-0.5">
          Thupui thlang la, sentence 5 ziak rawh. AI-in Mizo-in a siamtha ang che.
        </p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {PARAGRAPH_TOPICS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTopicId(t.id);
              setResult(null);
              setError(null);
            }}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
              topicId === t.id
                ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E]"
            }`}
          >
            {t.title}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-[#E8F2EE] p-4">
        <p className="text-base font-bold text-[#14211D]">
          {topic.title} <span className="text-sm font-medium text-[#14493A]">({topic.mz})</span>
        </p>
        <p className="text-xs text-[#2D5A4C] mt-1">{topic.guideMz}</p>
      </div>

      <div>
        <div className="flex justify-between text-xs text-[#6C7B75] mb-1 tabular-nums">
          <span>Sentence 5 ziak rawh:</span>
          <span>{sentenceCount} / 5 sentences</span>
        </div>
        <textarea
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="I wake up at 6 AM every morning. Then I wash my face and drink warm water..."
          className="w-full p-4 rounded-2xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm sm:text-base text-[#14211D]"
        />
      </div>

      <button
        type="button"
        onClick={handleCheck}
        disabled={loading || !text.trim()}
        className="min-h-[48px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
        <span>Paragraph Check rawh</span>
      </button>

      {error && <p className="text-sm text-[#B42318]">{error}</p>}
      {result && <ResultBox result={result} />}
    </section>
  );
}

function ApplicationSection({
  onRecordMistakes,
}: {
  onRecordMistakes: WritingStudioViewProps["onRecordMistakes"];
}) {
  const [tpl, setTpl] = useState<"leave" | "hostel" | "scholarship">("leave");
  const [name, setName] = useState("Jacob");
  const [classOrRole, setClassOrRole] = useState("BA 1st Semester");
  const [institution, setInstitution] = useState("Government Aizawl College");
  const [dateStr, setDateStr] = useState(getTodayKey());
  const [reason, setReason] = useState("I am suffering from fever and need rest for two days");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WritingModeResult | null>(null);

  const letter =
    tpl === "leave"
      ? `To,\nThe Principal,\n${institution},\nAizawl, Mizoram.\n\nDate: ${dateStr}\n\nSubject: Application for Leave of Absence\n\nRespected Sir / Madam,\n\nWith due respect, I, ${name}, a student of ${classOrRole}, kindly request you to grant me leave because ${reason}. I promise to catch up on all missed lessons promptly.\n\nI shall be very grateful to you for your kind consideration.\n\nYours faithfully,\n${name}\n${classOrRole}`
      : tpl === "hostel"
      ? `To,\nThe Hostel Warden,\n${institution},\nAizawl, Mizoram.\n\nDate: ${dateStr}\n\nSubject: Application for Hostel Accommodation\n\nRespected Sir / Madam,\n\nWith due respect, I, ${name}, currently studying in ${classOrRole}, wish to apply for a seat in the college hostel. My reason is: ${reason}. I promise to strictly follow all hostel rules and maintain discipline.\n\nKindly consider my application favourably.\n\nYours faithfully,\n${name}\n${classOrRole}`
      : `To,\nThe Principal / Scholarship Officer,\n${institution},\nAizawl, Mizoram.\n\nDate: ${dateStr}\n\nSubject: Application for Scholarship\n\nRespected Sir / Madam,\n\nI, ${name}, a student of ${classOrRole}, respectfully request financial scholarship support for the current academic year. ${reason}. I am a sincere and hardworking student, and this help will support my education greatly.\n\nI have attached my necessary documents for your kind review.\n\nYours faithfully,\n${name}\n${classOrRole}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePolish = async () => {
    setLoading(true);
    setResult(null);
    try {
      const r = await callWritingCheck({ mode: "application", text: letter });
      setResult(r);
      onRecordMistakes(mapMistakes(r, "Application Writing", "grammar"), "writing", r.score * 10);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <section className="lg:col-span-5 rounded-3xl bg-white border border-[#DFE4DE] p-5 space-y-3">
        <h2 className="text-lg font-bold text-[#14211D]">Application Template</h2>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: "leave", label: "Leave" },
            { id: "hostel", label: "Hostel" },
            { id: "scholarship", label: "Scholarship" },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setTpl(b.id as typeof tpl);
                setResult(null);
              }}
              className={`min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer border ${
                tpl === b.id
                  ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                  : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E]"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <label className="block text-xs font-medium text-[#4E5D57]">
          Hming (Your Name)
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
          />
        </label>
        <label className="block text-xs font-medium text-[#4E5D57]">
          Class / Course / Role
          <input
            value={classOrRole}
            onChange={(e) => setClassOrRole(e.target.value)}
            className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
          />
        </label>
        <label className="block text-xs font-medium text-[#4E5D57]">
          College / School / Office
          <input
            value={institution}
            onChange={(e) => setInstitution(e.target.value)}
            className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
          />
        </label>
        <label className="block text-xs font-medium text-[#4E5D57]">
          Date
          <input
            type="date"
            value={dateStr}
            onChange={(e) => setDateStr(e.target.value)}
            className="mt-1 w-full min-h-[42px] px-3 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
          />
        </label>
        <label className="block text-xs font-medium text-[#4E5D57]">
          A chhan (Reason in English)
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 w-full p-3 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm text-[#14211D]"
          />
        </label>
      </section>

      <section className="lg:col-span-7 rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-[#14211D]">Ready-to-use Application</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#EEF1EC] text-[#14211D] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copied ? "Copied!" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={handlePolish}
              disabled={loading}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#1B5E4B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>AI Check</span>
            </button>
          </div>
        </div>
        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#14211D] bg-[#F6F7F5] p-4 rounded-2xl border border-[#E6EBE5]">
          {letter}
        </pre>
        <AudioButtons text={letter} compact label="Chhiar ngaithla" />
        {result && <ResultBox result={result} />}
      </section>
    </div>
  );
}

function EssaySection() {
  const [selectedId, setSelectedId] = useState(1);
  const essay = ESSAY_TOPICS.find((e) => e.id === selectedId) || ESSAY_TOPICS[0];

  return (
    <div className="space-y-4">
      <section className="rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { step: "1. Introduction", mz: "A bul tanna: thupui chu eng nge a nih chiang taka tarlan." },
          { step: "2. Body", mz: "A lai: a chhan, thatna, emaw point 2–3 entirna nen." },
          { step: "3. Conclusion", mz: "A tawpna: tawi fel leh hriatreng tlak taka kharna." },
        ].map((p) => (
          <div key={p.step} className="rounded-2xl bg-white p-3.5">
            <p className="text-sm font-bold text-[#1B5E4B]">{p.step}</p>
            <p className="text-xs text-[#4E5D57] mt-0.5">{p.mz}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 rounded-3xl bg-white border border-[#DFE4DE] p-3 space-y-1 max-h-[380px] lg:max-h-[640px] overflow-y-auto">
          {ESSAY_TOPICS.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => setSelectedId(e.id)}
              className={`w-full px-3.5 py-2.5 rounded-xl text-left text-sm cursor-pointer transition ${
                e.id === selectedId
                  ? "bg-[#1B5E4B] text-white font-semibold"
                  : "hover:bg-[#F6F7F5] text-[#14211D]"
              }`}
            >
              <span className="tabular-nums mr-1.5">{e.id}.</span>
              {e.title}
            </button>
          ))}
        </div>

        <article className="lg:col-span-8 rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-medium text-[#1B5E4B]">Essay #{essay.id} of 20</p>
            <h2 className="text-2xl font-bold text-[#14211D]">{essay.title}</h2>
            <p className="text-sm text-[#4E5D57]">{essay.titleMz}</p>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl bg-[#EFF6FF] p-4">
              <p className="text-xs font-bold text-[#1D4ED8] mb-1">Introduction (A bul tanna)</p>
              <p className="text-sm sm:text-base text-[#14211D] leading-relaxed">{essay.introduction}</p>
            </div>
            <div className="rounded-2xl bg-[#F6F7F5] p-4">
              <p className="text-xs font-bold text-[#14211D] mb-1">Body (A lai pawimawh)</p>
              <p className="text-sm sm:text-base text-[#14211D] leading-relaxed">{essay.body}</p>
            </div>
            <div className="rounded-2xl bg-[#E8F2EE] p-4">
              <p className="text-xs font-bold text-[#14493A] mb-1">Conclusion (A tawp kharna)</p>
              <p className="text-sm sm:text-base text-[#14211D] leading-relaxed">{essay.conclusion}</p>
            </div>
          </div>

          <p className="text-sm text-[#35443E]">
            <strong>Mizo zirtirna:</strong> {essay.mizoExplain}
          </p>

          <div className="flex flex-wrap gap-2">
            {essay.keyVocab.map((v) => (
              <span key={v.en} className="px-3 py-1.5 rounded-xl bg-[#F6F7F5] text-xs font-medium text-[#35443E]">
                <strong>{v.en}</strong> = {v.mz}
              </span>
            ))}
          </div>

          <AudioButtons text={`${essay.introduction} ${essay.body} ${essay.conclusion}`} compact label="Essay ngaithla" />
        </article>
      </div>
    </div>
  );
}

function DiarySection({
  diaryEntries,
  onSaveDiary,
  onRecordMistakes,
}: {
  diaryEntries: DiaryEntry[];
  onSaveDiary: (entry: DiaryEntry) => void;
  onRecordMistakes: WritingStudioViewProps["onRecordMistakes"];
}) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WritingModeResult | null>(null);

  const avgScore =
    diaryEntries.length > 0
      ? (diaryEntries.reduce((s, d) => s + d.score, 0) / diaryEntries.length).toFixed(1)
      : null;

  const handleSave = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await callWritingCheck({ mode: "diary", text: text.trim() });
      setResult(r);
      onSaveDiary({
        id: `${Date.now()}`,
        date: getTodayKey(),
        text: text.trim(),
        corrected: r.corrected,
        mizoFeedback: r.overallMizoFeedback,
        score: r.score,
      });
      onRecordMistakes(mapMistakes(r, "Daily Diary", "grammar"), "writing", r.score * 10);
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#14211D]">Daily Diary (Sentence 3 nitin)</h2>
            <p className="text-sm text-[#4E5D57] mt-0.5">
              Vawiin i thiltih sentence 3 ziak la — AI-in a check a, a siamtha a, i hmasawnna a chhinchhiah zel ang.
            </p>
          </div>
          {avgScore && (
            <span className="px-3 py-1.5 rounded-xl bg-[#E8F2EE] text-xs font-bold text-[#14493A] tabular-nums">
              Avg: {avgScore}/10
            </span>
          )}
        </div>

        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Today I woke up early. I went to college and studied English. In the evening I drank tea with my family."
          className="w-full p-4 rounded-2xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm sm:text-base text-[#14211D]"
        />

        <button
          type="button"
          onClick={handleSave}
          disabled={loading || !text.trim()}
          className="min-h-[48px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Check &amp; Save Diary</span>
        </button>

        {error && <p className="text-sm text-[#B42318]">{error}</p>}
        {result && <ResultBox result={result} />}
      </section>

      {diaryEntries.length > 0 && (
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-3">
          <h3 className="text-base font-bold text-[#14211D]">
            Diary History ({diaryEntries.length})
          </h3>
          <div className="divide-y divide-[#EEF1EC]">
            {diaryEntries.slice(0, 12).map((d) => (
              <div key={d.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1">
                <div className="flex items-center justify-between text-xs text-[#6C7B75] tabular-nums">
                  <span>{d.date}</span>
                  <span className="font-bold text-[#1B5E4B]">{d.score}/10</span>
                </div>
                <p className="text-sm font-medium text-[#14211D]">{d.corrected}</p>
                <p className="text-xs text-[#4E5D57]">{d.mizoFeedback}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function SpellingSection({
  onRecordMistakes,
}: {
  onRecordMistakes: WritingStudioViewProps["onRecordMistakes"];
}) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WritingModeResult | null>(null);

  const handleCheck = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await callWritingCheck({ mode: "spelling", text: text.trim() });
      setResult(r);
      onRecordMistakes(mapMistakes(r, "Spelling Check", "spelling"), "spelling", r.score * 10);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#14211D]">Spelling Correction (AI)</h2>
          <p className="text-sm text-[#4E5D57] mt-0.5">
            English thu emaw sentence ziak la — spelling dik lo zawng zawng a man chhuak a, Mizo-in a hrilhfiah ang.
          </p>
        </div>

        <textarea
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Entirna: Tommorow I will recieve a beutiful goverment certificate."
          className="w-full p-4 rounded-2xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm sm:text-base text-[#14211D]"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCheck}
            disabled={loading || !text.trim()}
            className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Spelling Check rawh</span>
          </button>
          <button
            type="button"
            onClick={() => setText("Tommorow I will recieve a definately neccessary goverment letter.")}
            className="min-h-[46px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium cursor-pointer"
          >
            Entirna hmang
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl bg-[#FEE4E2] p-3.5 text-sm text-[#7A271A]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {result && <ResultBox result={result} />}
      </section>

      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-3">
        <h3 className="text-base font-bold text-[#14211D]">
          Spell dik lo thin 15 (Hriat reng tur)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SPELLING_DRILLS.map((s) => (
            <div key={s.right} className="rounded-2xl bg-[#F6F7F5] p-3.5">
              <p className="text-xs text-[#B42318] line-through">{s.wrong}</p>
              <p className="text-base font-bold text-[#1B5E4B]">{s.right}</p>
              <p className="text-xs text-[#4E5D57] mt-0.5">{s.tipMz}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function FormalInformalSection() {
  const [quizIdx, setQuizIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const pair = FORMAL_INFORMAL_PAIRS[quizIdx];
  const isRight = picked === pair.formal;

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6">
        <h2 className="text-xl font-bold text-[#14211D]">
          Formal vs Informal Writing
        </h2>
        <p className="text-sm text-[#4E5D57] mt-1">
          <strong>Formal</strong> chu officer, principal, office leh interview-ah hman tur. <strong>Informal</strong> chu thiante leh chhungkua bulah hman tur.
        </p>

        <div className="mt-4 space-y-2.5">
          {FORMAL_INFORMAL_PAIRS.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl bg-[#F6F7F5] p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-start"
            >
              <div>
                <p className="text-sm font-bold text-[#14211D]">{p.situation}</p>
                <p className="text-xs text-[#6C7B75]">{p.situationMz}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#B45309] mb-0.5">Informal (Thian)</p>
                <p className="text-sm text-[#35443E]">{p.informal}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#1B5E4B] mb-0.5">Formal (Officer)</p>
                <p className="text-sm font-semibold text-[#14211D]">{p.formal}</p>
                <p className="text-xs text-[#6C7B75] mt-0.5">{p.tipMz}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 max-w-2xl space-y-3">
        <p className="text-xs font-semibold text-[#1B5E4B]">Quick Quiz · Officer hnenah khawi zawk nge hman tur?</p>
        <p className="text-base font-bold text-[#14211D]">
          {pair.situation} ({pair.situationMz})
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[pair.informal, pair.formal].map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={picked !== null}
              onClick={() => setPicked(opt)}
              className={`min-h-[50px] px-4 py-2.5 rounded-xl border text-left text-sm font-medium flex items-center justify-between gap-2 cursor-pointer ${
                picked === null
                  ? "bg-[#F6F7F5] border-[#DFE4DE] hover:bg-[#E8F2EE]"
                  : opt === pair.formal
                  ? "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]"
                  : opt === picked
                  ? "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]"
                  : "bg-[#F6F7F5] border-[#E6EBE5] text-[#6C7B75]"
              }`}
            >
              <span>{opt}</span>
              {picked !== null && opt === pair.formal && <CheckCircle2 className="w-4 h-4 text-[#1B5E4B] shrink-0" />}
              {picked !== null && opt === picked && opt !== pair.formal && <XCircle className="w-4 h-4 text-[#B42318] shrink-0" />}
            </button>
          ))}
        </div>
        {picked !== null && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#35443E]">
              {isRight ? "A dik e! " : "Ennawn rawh: "}
              {pair.tipMz}
            </p>
            <button
              type="button"
              onClick={() => {
                setPicked(null);
                setQuizIdx((i) => (i + 1) % FORMAL_INFORMAL_PAIRS.length);
              }}
              className="min-h-[38px] px-4 rounded-xl bg-[#1B5E4B] text-white text-xs font-semibold cursor-pointer shrink-0"
            >
              Dawtleh
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

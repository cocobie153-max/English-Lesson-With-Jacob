import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  ArrowRight,
  Mic,
  Volume2,
  AlertCircle,
} from "lucide-react";
import { REAL_LIFE_MISSIONS } from "../data/examsAndMissionsData";
import { LISTENING_ITEMS, SENTENCE_PATTERNS } from "../data/patternsData";
import {
  INTERVIEW_DOS_DONTS,
  MIZO_COMMON_MISTAKES,
  THINK_IN_ENGLISH_STEPS,
} from "../data/tipsData";
import type {
  LiveReport,
  MistakeCategory,
  UserProgress,
  WritingCorrectionResponse,
} from "../types";
import { computeWordMatch, speakText } from "../utils/speech";
import { AudioButtons } from "./AudioButtons";
import type { AvatarGender, AvatarRole } from "./AvatarFace";
import { AvatarPicker } from "./AvatarPicker";
import { LiveVoiceSession } from "./LiveVoiceSession";
import { ShadowingView } from "./ShadowingView";
import { SpeakingChallengeView } from "./SpeakingChallengeView";
import { VoicePracticeBox } from "./VoicePracticeBox";

const LIVE_SCENARIOS = [
  { id: "shop", title: "In a shop", mz: "Dawr-a thil lei leh man zawhna" },
  { id: "college", title: "In college", mz: "College-a thian thar leh zirtirtu biakna" },
  { id: "friends", title: "With friends", mz: "Thiante nena titi pangngai" },
  { id: "travelling", title: "Travelling", mz: "Zin kawng, bus/rel channa" },
  { id: "help", title: "Asking for help", mz: "Tanpuina leh kawng zawhna" },
];

interface SpeakViewProps {
  progress: UserProgress;
  initialSubTab?: string;
  onMarkPatternPracticed: (patternId: string) => void;
  onToggleMission: (missionId: string) => void;
  onCompleteShadowing: (id: string, scorePct: number) => void;
  onCompleteSpeakingChallenge: (
    scoreOutOf10: number,
    mistakes: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => void;
  onLiveReportReady: (report: LiveReport, source: string) => void;
}

export function SpeakView({
  progress,
  initialSubTab,
  onMarkPatternPracticed,
  onToggleMission,
  onCompleteShadowing,
  onCompleteSpeakingChallenge,
  onLiveReportReady,
}: SpeakViewProps) {
  const validSubTabs = ["live", "challenge", "shadow", "missions", "patterns", "listen", "writing", "tips"] as const;
  const [subTab, setSubTab] = useState<(typeof validSubTabs)[number]>(
    validSubTabs.includes(initialSubTab as (typeof validSubTabs)[number])
      ? (initialSubTab as (typeof validSubTabs)[number])
      : "live"
  );
  const [activeScenario, setActiveScenario] = useState<string | null>(null);
  const [avatarRole, setAvatarRole] = useState<AvatarRole>("friend");
  const [avatarGender, setAvatarGender] = useState<AvatarGender>("female");

  const selectedScenarioObj = LIVE_SCENARIOS.find((s) => s.id === activeScenario);

  return (
    <div className="space-y-5 animate-soft-enter">
      <header>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#14211D]">
          Speak &amp; Live Voice
        </h1>
        <p className="text-sm sm:text-base text-[#4E5D57] mt-1">
          AI nen voice call ang maia inbiak, sentence pattern, ngaihthlak, writing check, leh tips.
        </p>
      </header>

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit max-w-full overflow-x-auto no-scrollbar">
        {[
          { id: "live", label: "Live Voice" },
          { id: "challenge", label: "1-Min Challenge" },
          { id: "shadow", label: "Shadowing" },
          { id: "missions", label: "Missions" },
          { id: "patterns", label: "Patterns (12)" },
          { id: "listen", label: "Ngaithla" },
          { id: "writing", label: "Write Check" },
          { id: "tips", label: "Tips" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setSubTab(t.id as typeof subTab);
              setActiveScenario(null);
            }}
            className={`px-4 min-h-[42px] rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
              subTab === t.id
                ? "bg-white text-[#14211D] shadow-xs"
                : "text-[#4E5D57] hover:text-[#14211D]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "challenge" && (
        <SpeakingChallengeView onComplete={onCompleteSpeakingChallenge} />
      )}
      {subTab === "shadow" && (
        <ShadowingView
          completedIds={progress.shadowingDone}
          onComplete={onCompleteShadowing}
        />
      )}
      {subTab === "missions" && (
        <section className="space-y-3 max-w-3xl">
          <div className="rounded-3xl bg-white border border-[#DFE4DE] p-5">
            <h2 className="text-xl font-bold text-[#14211D]">Real-Life Missions (12)</h2>
            <p className="text-sm text-[#4E5D57] mt-1">
              App pawnlamah English hman tak takna — ni khatah mission pakhat ti chhin rawh! Zawh tawh: {progress.completedMissions.length}/{REAL_LIFE_MISSIONS.length}
            </p>
          </div>
          {REAL_LIFE_MISSIONS.map((m) => {
            const done = progress.completedMissions.includes(m.id);
            return (
              <article key={m.id} className="rounded-2xl bg-white border border-[#DFE4DE] p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#1B5E4B]">{m.placeMz}</p>
                    <h3 className="text-base font-bold text-[#14211D]">{m.title}</h3>
                    <p className="text-sm text-[#4E5D57]">{m.titleMz}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleMission(m.id)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 border ${
                      done
                        ? "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]"
                        : "bg-[#F6F7F5] border-[#DFE4DE] text-[#35443E]"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{done ? "Zawh tawh" : "Mark Zawh"}</span>
                  </button>
                </div>
                <p className="text-sm text-[#35443E]">{m.taskMz}</p>
                <div className="rounded-xl bg-[#F6F7F5] p-3.5 space-y-1">
                  <p className="text-sm font-semibold text-[#14211D]">{m.scriptEn}</p>
                  <p className="text-xs text-[#4E5D57]">{m.scriptMz}</p>
                  <div className="pt-1">
                    <AudioButtons text={m.scriptEn} compact />
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {subTab === "live" && (
        activeScenario && selectedScenarioObj ? (
          <LiveVoiceSession
            mode="conversation"
            avatarRole={avatarRole}
            avatarGender={avatarGender}
            scenario={selectedScenarioObj.id}
            title={selectedScenarioObj.title}
            subtitleMz={selectedScenarioObj.mz}
            onClose={() => setActiveScenario(null)}
            onReportReady={(r) => onLiveReportReady(r, `Live Voice: ${selectedScenarioObj.title}`)}
          />
        ) : (
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-[#14211D]">
                AI Video Call ang maia hmaichhan inbiakna
              </h2>
              <p className="text-sm text-[#4E5D57] mt-1">
                Avatar thlang la, i kawm duhna situation thlang rawh. AI a tawng hmasa ang · I pawt chat thei · Second 5 i ngawih chuan Mizo hint a lo pe ang · Tawpah mark report a pe ang.
              </p>
            </div>

            <div className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-4 sm:p-5 space-y-2.5">
              <p className="text-sm font-semibold text-[#14211D]">
                Tu nge biak i duh? (Avatar thlang rawh)
              </p>
              <AvatarPicker
                role={avatarRole}
                gender={avatarGender}
                onChangeRole={setAvatarRole}
                onChangeGender={setAvatarGender}
                allowRoleSwitch
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {LIVE_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setActiveScenario(sc.id)}
                  className="rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] hover:border-[#1B5E4B] hover:bg-[#E8F2EE] p-5 text-left transition cursor-pointer flex flex-col justify-between min-h-[120px]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#1B5E4B] text-white flex items-center justify-center mb-3">
                    <Mic className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-[#14211D]">{sc.title}</p>
                    <p className="text-xs text-[#4E5D57] mt-0.5">{sc.mz}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )
      )}

      {subTab === "patterns" && (
        <PatternsSection
          practicedPatterns={progress.practicedPatterns}
          onMarkPracticed={onMarkPatternPracticed}
        />
      )}
      {subTab === "listen" && <ListeningSection />}
      {subTab === "writing" && <WritingSection />}
      {subTab === "tips" && <TipsSection />}
    </div>
  );
}

function PatternsSection({
  practicedPatterns,
  onMarkPracticed,
}: {
  practicedPatterns: string[];
  onMarkPracticed: (id: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(SENTENCE_PATTERNS[0].id);
  const [pickedEndingIdx, setPickedEndingIdx] = useState(0);
  const [customSentence, setCustomSentence] = useState("");
  const [checkLoading, setCheckLoading] = useState(false);
  const [checkResult, setCheckResult] = useState<WritingCorrectionResponse | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  const pattern = SENTENCE_PATTERNS.find((p) => p.id === selectedId) || SENTENCE_PATTERNS[0];
  const ending = pattern.builderEndings[pickedEndingIdx] || pattern.builderEndings[0];
  const builtSentence = pattern.pattern.replace("...", ending.en).replace(" ?", "?");
  const builtMizo = pattern.mizoMeaning.replace("...", ending.mz);

  const handleCheckCustom = async () => {
    if (!customSentence.trim()) return;
    setCheckLoading(true);
    setCheckError(null);
    setCheckResult(null);
    try {
      const res = await fetch("/api/correct-writing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: customSentence.trim(),
          pattern: pattern.pattern,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckError(data.error || "Check a theih loh. Bei leh rawh.");
      } else {
        setCheckResult(data as WritingCorrectionResponse);
        onMarkPracticed(pattern.id);
      }
    } catch {
      setCheckError("Internet check la, bei leh rawh.");
    } finally {
      setCheckLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Pattern selector list */}
      <div className="lg:col-span-4 rounded-3xl bg-white border border-[#DFE4DE] p-3 space-y-1 max-h-[420px] lg:max-h-[680px] overflow-y-auto">
        {SENTENCE_PATTERNS.map((p) => {
          const active = p.id === pattern.id;
          const done = practicedPatterns.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedId(p.id);
                setPickedEndingIdx(0);
                setCheckResult(null);
                setCheckError(null);
                setCustomSentence("");
              }}
              className={`w-full px-4 py-3 rounded-2xl text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                active ? "bg-[#1B5E4B] text-white" : "hover:bg-[#F6F7F5] text-[#14211D]"
              }`}
            >
              <div>
                <p className="text-sm font-semibold">{p.pattern}</p>
                <p className={`text-xs mt-0.5 ${active ? "text-white/80" : "text-[#4E5D57]"}`}>
                  {p.mizoMeaning}
                </p>
              </div>
              {done && (
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${active ? "text-white" : "text-[#1B5E4B]"}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Interactive Pattern Builder */}
      <div className="lg:col-span-8 space-y-5">
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
          <h2 className="text-2xl font-bold text-[#14211D]">{pattern.pattern}</h2>
          <p className="text-base font-semibold text-[#1B5E4B] mt-0.5">
            = {pattern.mizoMeaning}
          </p>
          <p className="text-sm text-[#4E5D57] mt-2">{pattern.tipMz}</p>

          {/* Build a sentence */}
          <div className="mt-5 rounded-2xl bg-[#E8F2EE] p-5">
            <p className="text-xs font-medium text-[#14493A] mb-1">
              Tawngkam siam chhuah:
            </p>
            <p className="text-xl sm:text-2xl font-bold text-[#14211D]">
              {builtSentence}
            </p>
            <p className="text-sm text-[#2D5A4C] mt-1">{builtMizo}</p>
            <div className="mt-3">
              <AudioButtons text={builtSentence} compact />
            </div>
          </div>

          <p className="text-xs font-medium text-[#4E5D57] mt-4 mb-2">
            A tawp thlak kual chhin rawh:
          </p>
          <div className="flex flex-wrap gap-2">
            {pattern.builderEndings.map((end, idx) => (
              <button
                key={end.en}
                type="button"
                onClick={() => {
                  setPickedEndingIdx(idx);
                  onMarkPracticed(pattern.id);
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium transition cursor-pointer border ${
                  pickedEndingIdx === idx
                    ? "bg-[#1B5E4B] border-[#1B5E4B] text-white"
                    : "bg-[#F6F7F5] border-[#DFE4DE] text-[#14211D] hover:bg-[#E8F2EE]"
                }`}
              >
                {end.en}
              </button>
            ))}
          </div>

          <VoicePracticeBox
            targetText={builtSentence}
            onSuccess={() => onMarkPracticed(pattern.id)}
          />
        </section>

        {/* Make your own sentence */}
        <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
          <h3 className="text-base font-semibold text-[#14211D]">
            Mahni sentence han siam ve teh
          </h3>
          <p className="text-xs text-[#4E5D57] mt-0.5 mb-3">
            &ldquo;{pattern.pattern}&rdquo; hmangin sentence pakhat ziak la, AI-in Mizo tawngin a lo check ang che.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={customSentence}
              onChange={(e) => setCustomSentence(e.target.value)}
              placeholder={`Entirna: ${builtSentence}`}
              className="flex-1 min-h-[48px] px-4 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-base text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
            />
            <button
              type="button"
              onClick={handleCheckCustom}
              disabled={checkLoading || !customSentence.trim()}
              className="min-h-[48px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              {checkLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Check rawh</span>
            </button>
          </div>
          {checkError && (
            <p className="mt-3 text-sm text-[#B42318]">{checkError}</p>
          )}
          {checkResult && <CorrectionCard result={checkResult} />}
        </section>
      </div>
    </div>
  );
}

function ListeningSection() {
  const [idx, setIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [checked, setChecked] = useState(false);

  const item = LISTENING_ITEMS[idx];
  const result = checked ? computeWordMatch(item.text, typed) : null;

  const handleNext = () => {
    setIdx((i) => (i + 1) % LISTENING_ITEMS.length);
    setTyped("");
    setChecked(false);
  };

  return (
    <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 max-w-3xl">
      <div className="flex items-center justify-between gap-2 text-xs text-[#6C7B75] mb-3 tabular-nums">
        <span>
          Listening Drill {idx + 1} / {LISTENING_ITEMS.length}
        </span>
        <span>Ngaithla la, i hriat ang ziak rawh</span>
      </div>

      <div className="rounded-2xl bg-[#F6F7F5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => speakText(item.text, false)}
            className="w-12 h-12 rounded-2xl bg-[#1B5E4B] text-white flex items-center justify-center hover:bg-[#14493A] cursor-pointer shrink-0"
            aria-label="Play audio"
          >
            <Volume2 className="w-6 h-6" />
          </button>
          <div>
            <p className="text-base font-semibold text-[#14211D]">
              Audio ngaithla rawh
            </p>
            <p className="text-xs text-[#4E5D57]">{item.tipMz}</p>
          </div>
        </div>
        <AudioButtons text={item.text} label="Normal" />
      </div>

      <div className="mt-5">
        <label htmlFor="dictation-input" className="block text-sm font-medium text-[#14211D] mb-2">
          I hriat sentence kha English-in ziak rawh:
        </label>
        <input
          id="dictation-input"
          type="text"
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            if (checked) setChecked(false);
          }}
          placeholder="Hetah ziak rawh..."
          className="w-full min-h-[50px] px-4 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-base text-[#14211D] focus:outline-2 focus:outline-[#1B5E4B]"
        />
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setChecked(true)}
            disabled={!typed.trim()}
            className="min-h-[46px] px-5 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold hover:bg-[#14493A] disabled:opacity-50 cursor-pointer"
          >
            Check rawh
          </button>
          <button
            type="button"
            onClick={() => {
              setTyped(item.text);
              setChecked(true);
            }}
            className="min-h-[46px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium hover:bg-[#E1E6DF] cursor-pointer"
          >
            Chhanna en
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="min-h-[46px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium hover:bg-[#E1E6DF] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>A dawtleh</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {result && (
        <div className="mt-5 rounded-2xl bg-[#E8F2EE] p-4 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[#14493A]">
              Chhanna dik: {item.text}
            </p>
            <span className="text-sm font-bold text-[#1B5E4B] tabular-nums">
              {result.score}%
            </span>
          </div>
          <p className="text-sm text-[#2D5A4C]">Mizo: {item.mizo}</p>
        </div>
      )}

      <VoicePracticeBox
        targetText={item.text}
        titleMz="Tunah i aw record la, he sentence hi sawi ve rawh"
      />
    </section>
  );
}

function WritingSection() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<WritingCorrectionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheck = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/correct-writing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Check a theih loh. Bei leh rawh.");
      } else {
        setResult(data as WritingCorrectionResponse);
      }
    } catch {
      setError("Internet check la, bei leh rawh.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6 max-w-3xl space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-[#14211D]">
          Writing Correction (AI in Mizo-in a siamtha)
        </h2>
        <p className="text-sm text-[#4E5D57] mt-1">
          English sentence emaw introduction tawi ziak la, a tihsual leh a dik zawk Mizo tawngin a hrilhfiah ang che.
        </p>
      </div>

      <textarea
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Entirna: Yesterday I go to Aizawl and I am agree with my friend."
        className="w-full p-4 rounded-2xl border border-[#DFE4DE] bg-[#F6F7F5] text-base text-[#14211D] placeholder:text-[#6C7B75] focus:outline-2 focus:outline-[#1B5E4B]"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCheck}
          disabled={loading || !text.trim()}
          className="min-h-[48px] px-6 rounded-xl bg-[#1B5E4B] text-white font-semibold text-sm hover:bg-[#14493A] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Check &amp; Hrilhfiah rawh</span>
        </button>
        <button
          type="button"
          onClick={() =>
            setText("I am agree with you. Yesterday I go to market and buyed a book.")
          }
          className="min-h-[48px] px-4 rounded-xl bg-[#EEF1EC] text-[#35443E] text-sm font-medium hover:bg-[#E1E6DF] cursor-pointer"
        >
          Entirna hmang
        </button>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl bg-[#FEE4E2] p-4 text-sm text-[#7A271A]">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && <CorrectionCard result={result} />}
    </section>
  );
}

function CorrectionCard({ result }: { result: WritingCorrectionResponse }) {
  return (
    <div className="mt-4 rounded-2xl bg-[#F6F7F5] border border-[#DFE4DE] p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#1B5E4B] mb-1">
            {result.isGood ? "A dik thlap e!" : "A dik zawk:"}
          </p>
          <p className="text-lg font-bold text-[#14211D]">{result.corrected}</p>
          <p className="text-sm text-[#4E5D57] mt-1">
            Mizo: {result.mizoTranslation}
          </p>
        </div>
        <AudioButtons text={result.corrected} compact />
      </div>

      <p className="text-sm text-[#35443E] pt-3 border-t border-[#E6EBE5]">
        {result.overallMizoFeedback}
      </p>

      {result.mistakes.length > 0 && (
        <div className="space-y-2 pt-2">
          <p className="text-xs font-semibold text-[#14211D]">Tihsual siamthatna:</p>
          {result.mistakes.map((m, idx) => (
            <div key={`${m.wrong}-${idx}`} className="rounded-xl bg-white p-3.5 border border-[#E6EBE5]">
              <p className="text-xs text-[#B42318] line-through">{m.wrong}</p>
              <p className="text-sm font-semibold text-[#1B5E4B]">{m.right}</p>
              <p className="text-xs text-[#4E5D57] mt-1">{m.mizoExplanation}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TipsSection() {
  return (
    <div className="space-y-6">
      {/* Do not say / Say this instead */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
        <h2 className="text-xl font-semibold text-[#14211D] mb-1">
          Hei ti suh, he tiang hian sawi rawh
        </h2>
        <p className="text-sm text-[#4E5D57] mb-5">
          Mizo tawng hmangtute tihsual thin 18 leh a dik zawk:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {MIZO_COMMON_MISTAKES.map((m) => (
            <div key={m.id} className="rounded-2xl bg-[#F6F7F5] p-4 space-y-1">
              <p className="text-sm text-[#B42318] line-through">{m.wrong}</p>
              <p className="text-base font-bold text-[#1B5E4B]">{m.right}</p>
              <p className="text-xs text-[#6C7B75]">Awmzia: {m.wrongMz}</p>
              <p className="text-sm text-[#35443E]">{m.explainMz}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How to think in English */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
        <h2 className="text-xl font-semibold text-[#14211D] mb-4">
          Engtin nge English-a ngaihtuah (think) dan tur?
        </h2>
        <div className="space-y-3">
          {THINK_IN_ENGLISH_STEPS.map((s) => (
            <div key={s.title} className="rounded-2xl bg-[#F6F7F5] p-4">
              <p className="text-base font-semibold text-[#14211D]">{s.title}</p>
              <p className="text-sm text-[#4E5D57] mt-1">{s.descMz}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interview Dos & Don'ts */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
          <h3 className="text-lg font-semibold text-[#1B5E4B] mb-3">
            Interview tih tur (Do&apos;s)
          </h3>
          <ul className="space-y-3">
            {INTERVIEW_DOS_DONTS.dos.map((d) => (
              <li key={d.en} className="text-sm">
                <p className="font-semibold text-[#14211D]">{d.en}</p>
                <p className="text-[#4E5D57]">{d.mz}</p>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
          <h3 className="text-lg font-semibold text-[#B42318] mb-3">
            Interview tih loh tur (Don&apos;ts)
          </h3>
          <ul className="space-y-3">
            {INTERVIEW_DOS_DONTS.donts.map((d) => (
              <li key={d.en} className="text-sm">
                <p className="font-semibold text-[#14211D]">{d.en}</p>
                <p className="text-[#4E5D57]">{d.mz}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

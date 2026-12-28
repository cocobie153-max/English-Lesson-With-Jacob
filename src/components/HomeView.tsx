import {
  ArrowRight,
  Bell,
  BookMarked,
  BookOpen,
  Camera,
  CheckCircle2,
  Compass,
  Download,
  FileCheck2,
  Flame,
  Lightbulb,
  Loader2,
  MessageSquareText,
  PenLine,
  Search,
  Sparkles,
  Target,
  Timer,
  Volume2,
} from "lucide-react";
import { useState } from "react";
import { REAL_LIFE_MISSIONS } from "../data/examsAndMissionsData";
import { GRAMMAR_LESSONS } from "../data/grammarData";
import { DAILY_WORDS } from "../data/wordsData";
import { fetchAIWithResilience } from "../utils/aiClient";
import { usePWAInstall, useOnlineStatus } from "../hooks/usePWA";
import type { AppTab, UserProgress } from "../types";
import { speakText } from "../utils/speech";
import { getSkillAverages } from "../utils/storage";

interface HomeViewProps {
  progress: UserProgress;
  onNavigate: (tab: AppTab, subTab?: string) => void;
  onOpenLesson: (lessonId: number) => void;
  onOpenLevelTest: () => void;
  onOpenUnlock: () => void;
  onUpdateReminder: (enabled: boolean, time: string) => void;
  onToggleMission: (missionId: string) => void;
}

const HERO_IMAGE = "/src/assets/images/hero_study_hills_1798379712258.jpg";

export function HomeView({
  progress,
  onNavigate,
  onOpenLesson,
  onOpenLevelTest,
  onOpenUnlock,
  onUpdateReminder,
  onToggleMission,
}: HomeViewProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [heroError, setHeroError] = useState(false);
  const [aiTipLoading, setAiTipLoading] = useState(false);
  const [aiTip, setAiTip] = useState<{
    greetingMz: string;
    strengthMz: string;
    weaknessMz: string;
    adviceMz: string;
  } | null>(null);

  const skillAverages = getSkillAverages(progress.skillStats);
  const trackedSkills = skillAverages.filter((s) => s.avg !== null);
  const strongest = trackedSkills.length > 0
    ? [...trackedSkills].sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))[0]
    : null;
  const weakest = trackedSkills.length > 0
    ? [...trackedSkills].sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))[0]
    : null;

  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  const todayMission = REAL_LIFE_MISSIONS[dayOfYear % REAL_LIFE_MISSIONS.length];
  const missionDone = progress.completedMissions.includes(todayMission.id);

  const weakTarget: { tab: AppTab; sub?: string; label: string } = (() => {
    switch (weakest?.skill) {
      case "vocabulary":
        return { tab: "words", sub: "essential", label: "1000 Words ennawn" };
      case "pronunciation":
        return { tab: "speak", sub: "shadow", label: "Shadowing Practice" };
      case "writing":
        return { tab: "write", sub: "sentence", label: "Writing Studio" };
      case "spelling":
        return { tab: "write", sub: "spelling", label: "Spelling Check" };
      case "interview":
        return { tab: "interview", label: "Interview Practice" };
      default:
        return { tab: "grammar", sub: "mistakes", label: "Grammar & Mistakes" };
    }
  })();

  const handleLoadAdaptiveTip = async () => {
    setAiTipLoading(true);
    try {
      const stats = {
        completedLessons: progress.completedLessons.length,
        wordsLearned: Object.values(progress.wordReviews).filter((w) => w.learned).length,
        essential1000: progress.essential1000Learned.length,
        mistakesOpen: progress.mistakes.filter((m) => !m.mastered).length,
        diaryCount: progress.diaryEntries.length,
        skills: skillAverages,
      };
      const data = await fetchAIWithResilience<{
        greetingMz: string;
        strengthMz: string;
        weaknessMz: string;
        adviceMz: string;
      }>({
        endpoint: "/api/adaptive-plan",
        body: { stats },
        cacheNamespace: "adaptive_plan",
        ttlMs: 1000 * 60 * 60 * 6,
        fallback: () => ({
          greetingMz: "Welcome back! Keep your 15-minute daily habit going strong.",
          strengthMz: `Completed ${stats.completedLessons} grammar lessons and learned ${stats.wordsLearned} daily words.`,
          weaknessMz: `Focus area: ${weakTarget.label} (${stats.mistakesOpen} open mistakes to review).`,
          adviceMz: "Review 5 daily words and practice 2 short spoken sentences aloud today.",
        }),
      });
      setAiTip(data);
    } catch {
      // keep local adaptive card visible offline
    } finally {
      setAiTipLoading(false);
    }
  };

  const nextLesson =
    GRAMMAR_LESSONS.find((l) => !progress.completedLessons.includes(l.id)) ||
    GRAMMAR_LESSONS[0];

  const wordsLearnedCount = Object.values(progress.wordReviews).filter(
    (w) => w.learned
  ).length;

  const dueRevisionCount = Object.values(progress.wordReviews).filter(
    (w) => w.learned && w.nextReviewAt <= Date.now()
  ).length;

  const todayDayNum = Math.min(12, Math.floor(wordsLearnedCount / 5) + 1);
  const todayWords = DAILY_WORDS.filter((w) => w.day === todayDayNum);
  const todayWordsDone = todayWords.filter(
    (w) => progress.wordReviews[w.id]?.learned
  ).length;

  const todaySpeakingSentences = [
    { en: "I am ready to learn English.", mz: "English zir turin ka inpeih tawh." },
    { en: "This place is suitable for studying.", mz: "He hmun hi zir nan a remchang." },
    { en: "I want to speak with confidence.", mz: "Inringtawk taka tawng ka duh." },
    { en: "Could you please speak slowly?", mz: "Khawngaihin muangchangin i tawng thei em?" },
    { en: "Thank you for your help.", mz: "I tanpuina avangin ka lawm e." },
  ];

  const lessonDone = progress.completedLessons.includes(nextLesson.id);
  const reminderLabel = progress.dailyReminderEnabled
    ? `Daily at ${progress.dailyReminderTime}`
    : "Reminder off";

  const handleToggleReminder = async () => {
    const nextEnabled = !progress.dailyReminderEnabled;
    if (nextEnabled && typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore if notifications blocked in iframe
      }
    }
    onUpdateReminder(nextEnabled, progress.dailyReminderTime);
  };

  return (
    <div className="space-y-6 animate-soft-enter">
      {/* Hero Card — clean split layout on desktop */}
      <section className="rounded-3xl bg-white border border-[#DFE4DE] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="p-6 sm:p-8 lg:col-span-7 flex flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-[#1B5E4B] mb-2">
              Welcome! · Today&apos;s 15-Minute Lesson
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#14211D] leading-tight">
              Think and speak English with confidence
            </h1>
            <p className="mt-3 text-base text-[#4E5D57] leading-relaxed max-w-xl">
              Study just 15 minutes daily in simple English—with helpful Mizo meanings and explanations whenever you need them.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onOpenLesson(nextLesson.id)}
              className="min-h-[50px] px-6 rounded-xl bg-[#1B5E4B] text-white font-semibold text-base inline-flex items-center justify-center gap-2 hover:bg-[#14493A] active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
            >
              <span>Start Lesson {nextLesson.id}</span>
              <ArrowRight className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate("words", "today")}
              className="min-h-[50px] px-5 rounded-xl bg-[#EEF1EC] text-[#14211D] font-medium text-base inline-flex items-center justify-center hover:bg-[#E1E6DF] transition cursor-pointer whitespace-nowrap"
            >
              Learn 5 New Words
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={install}
                className="min-h-[50px] px-4 rounded-xl border border-[#DFE4DE] text-[#1B5E4B] font-medium text-sm inline-flex items-center gap-1.5 hover:bg-[#E8F2EE] transition cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                <span>Install app</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative lg:col-span-5 min-h-[200px] lg:min-h-[260px] bg-[#E8F2EE]">
          {!heroError ? (
            <img
              src={HERO_IMAGE}
              alt="Peaceful wooden study desk overlooking misty green hills at morning"
              referrerPolicy="no-referrer"
              onError={() => setHeroError(true)}
              className="w-full h-full object-cover lg:h-full"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#1B5E4B] to-[#0F382C] text-white">
              <BookOpen className="w-10 h-10 mb-2 opacity-90" />
              <p className="font-display font-semibold text-lg">Jacob English</p>
              <p className="text-sm opacity-80">Nitin minute 15</p>
            </div>
          )}
        </div>
      </section>

      {/* Progress Summary Strip */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-[#DFE4DE] p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#4E5D57] mb-1">
            <Flame className="w-4 h-4 text-[#B45309] shrink-0" />
            <span>Streak</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#14211D] font-display tabular-nums">
            {progress.streakCount}
          </p>
          <p className="text-xs text-[#6C7B75] mt-0.5">days in a row</p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DFE4DE] p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#4E5D57] mb-1">
            <BookOpen className="w-4 h-4 text-[#1B5E4B] shrink-0" />
            <span>Words</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#14211D] font-display tabular-nums">
            {wordsLearnedCount}
          </p>
          <p className="text-xs text-[#6C7B75] mt-0.5">learned ({dueRevisionCount} due)</p>
        </div>

        <div className="rounded-2xl bg-white border border-[#DFE4DE] p-4 sm:p-5">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-[#4E5D57] mb-1">
            <CheckCircle2 className="w-4 h-4 text-[#1B5E4B] shrink-0" />
            <span>Grammar</span>
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#14211D] font-display tabular-nums">
            {progress.completedLessons.length}/{GRAMMAR_LESSONS.length}
          </p>
          <p className="text-xs text-[#6C7B75] mt-0.5">lessons done</p>
        </div>
      </section>

      {/* Adaptive AI Teacher + Today's Real-Life Mission */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] p-5 sm:p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#14493A] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" />
                <span>Adaptive AI Teacher</span>
              </p>
              <h2 className="text-lg sm:text-xl font-bold text-[#14211D] mt-0.5">
                {weakest
                  ? `Focus on ${weakest.labelMz} today`
                  : "Your daily lessons adapt to your progress"}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleLoadAdaptiveTip}
              disabled={aiTipLoading}
              className="min-h-[38px] px-3.5 rounded-xl bg-white border border-[#CFE1D9] text-xs font-semibold text-[#14493A] inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
            >
              {aiTipLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>AI Coach Tip</span>
            </button>
          </div>

          {strongest && weakest ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white p-3.5">
                <p className="text-xs text-[#6C7B75]">Strongest Skill</p>
                <p className="text-sm font-bold text-[#1B5E4B] mt-0.5">
                  {strongest.labelMz} · {strongest.avg}%
                </p>
              </div>
              <div className="rounded-2xl bg-white p-3.5">
                <p className="text-xs text-[#6C7B75]">Needs Practice</p>
                <p className="text-sm font-bold text-[#B45309] mt-0.5">
                  {weakest.labelMz} · {weakest.avg}%
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#2D5A4C]">
              Try a Grammar quiz, Exam, Writing check, or Shadowing drill so your coach can track strengths and focus areas.
            </p>
          )}

          {aiTip && (
            <div className="rounded-2xl bg-white/90 p-3.5 text-sm text-[#35443E] space-y-1">
              <p className="font-semibold text-[#14211D]">{aiTip.greetingMz}</p>
              <p>{aiTip.adviceMz}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate(weakTarget.tab, weakTarget.sub)}
              className="min-h-[44px] px-4 rounded-xl bg-[#1B5E4B] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{weakTarget.label}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate("grammar", "mistakes")}
              className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE1D9] text-[#14211D] text-sm font-medium cursor-pointer"
            >
              Mistakes ({progress.mistakes.filter((m) => !m.mastered).length})
            </button>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#1B5E4B] inline-flex items-center gap-1.5">
              <Target className="w-4 h-4" />
              <span>Today&apos;s Real-Life Mission</span>
            </p>
            <h2 className="text-lg font-bold text-[#14211D]">{todayMission.title}</h2>
            <p className="text-sm text-[#4E5D57]">{todayMission.taskMz}</p>
            <p className="text-sm font-semibold text-[#14211D] bg-[#F6F7F5] rounded-xl p-3">
              &ldquo;{todayMission.scriptEn}&rdquo;
            </p>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onToggleMission(todayMission.id)}
              className={`flex-1 min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                missionDone
                  ? "bg-[#E8F2EE] text-[#14493A]"
                  : "bg-[#1B5E4B] text-white"
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{missionDone ? "Completed!" : "Mark Completed"}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate("speak", "missions")}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#EEF1EC] text-[#35443E] text-xs font-medium cursor-pointer"
            >
              All 12
            </button>
          </div>
        </section>
      </div>

      {/* Main 2-column content: Today's 15-min Plan + Quick Tools & Reminder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 rounded-3xl bg-white border border-[#DFE4DE] p-6">
          <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-[#E6EBE5]">
            <h2 className="text-xl font-semibold text-[#14211D]">
              Today&apos;s 15-Minute Plan
            </h2>
            <span className="text-xs text-[#6C7B75] whitespace-nowrap">
              3 easy steps
            </span>
          </div>

          <div className="divide-y divide-[#EEF1EC]">
            {/* Step 1: 5 New Words */}
            <button
              type="button"
              onClick={() => onNavigate("words", "today")}
              className="w-full py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F6F7F5] -mx-2 px-2 rounded-xl transition cursor-pointer"
            >
              <div>
                <p className="text-base font-semibold text-[#14211D]">
                  1. Learn 5 New Words (Day {todayDayNum})
                </p>
                <p className="text-sm text-[#4E5D57] mt-0.5">
                  {todayWords.map((w) => w.word).join(", ")}
                </p>
                <p className="text-xs text-[#6C7B75] mt-1 tabular-nums">
                  {todayWordsDone}/5 done · 5 min
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-[#1B5E4B] shrink-0" />
            </button>

            {/* Step 2: 1 Grammar Lesson */}
            <button
              type="button"
              onClick={() => onOpenLesson(nextLesson.id)}
              className="w-full py-4 flex items-center justify-between gap-4 text-left hover:bg-[#F6F7F5] -mx-2 px-2 rounded-xl transition cursor-pointer"
            >
              <div>
                <p className="text-base font-semibold text-[#14211D]">
                  2. Grammar Lesson {nextLesson.id}: {nextLesson.title}
                </p>
                <p className="text-sm text-[#4E5D57] mt-0.5">{nextLesson.titleMz}</p>
                <p className="text-xs text-[#6C7B75] mt-1">
                  {lessonDone ? "Completed" : "Not finished"} · 10 quiz Qs · 6 min
                </p>
              </div>
              <ArrowRight className="w-5 h-5 text-[#1B5E4B] shrink-0" />
            </button>

            {/* Step 3: 5 Speaking Sentences */}
            <div className="pt-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-base font-semibold text-[#14211D]">
                    3. Speak 5 Sentences Aloud
                  </p>
                  <p className="text-xs text-[#6C7B75]">
                    Tap to listen, then repeat aloud · 4 min
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("speak", "listen")}
                  className="text-sm font-medium text-[#1B5E4B] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Practice more
                </button>
              </div>

              <div className="space-y-2">
                {todaySpeakingSentences.map((s) => (
                  <button
                    key={s.en}
                    type="button"
                    onClick={() => speakText(s.en, false)}
                    className="w-full flex items-center justify-between gap-3 rounded-xl bg-[#F6F7F5] hover:bg-[#E8F2EE] px-4 py-3 text-left transition cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#14211D]">{s.en}</p>
                    </div>
                    <Volume2 className="w-4.5 h-4.5 text-[#1B5E4B] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Right column: Tools & Reminder */}
        <div className="lg:col-span-5 space-y-5">
          {/* Quick Learning Tools */}
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
            <h2 className="text-xl font-semibold text-[#14211D] pb-4 border-b border-[#E6EBE5]">
              Quick Learning Tools
            </h2>
            <div className="grid grid-cols-2 gap-3 pt-4">
              <button
                type="button"
                onClick={() => onNavigate("words", "camera")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <Camera className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Camera Translate</p>
                  <p className="text-xs text-[#4E5D57]">Book &amp; signboard → Mizo</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("words", "essential")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <BookOpen className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">1000 Words</p>
                  <p className="text-xs text-[#4E5D57] tabular-nums">
                    {progress.essential1000Learned.length} thiam tawh
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("grammar", "exam")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <FileCheck2 className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Exam Mode</p>
                  <p className="text-xs text-[#4E5D57]">College, MPSC, SSC</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("speak", "challenge")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <Timer className="w-5 h-5 text-[#B45309]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">1-Min Speaking</p>
                  <p className="text-xs text-[#4E5D57]">Daily speaking timer</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("grammar", "mistakes")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <BookMarked className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Mistakes</p>
                  <p className="text-xs text-[#4E5D57] tabular-nums">
                    {progress.mistakes.filter((m) => !m.mastered).length} ennawn tur
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("write", "essay")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <PenLine className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Writing Studio</p>
                  <p className="text-xs text-[#4E5D57]">Essay, Diary, Letter</p>
                </div>
              </button>

              <button
                type="button"
                onClick={onOpenLevelTest}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <Compass className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Level Test</p>
                  <p className="text-xs text-[#4E5D57]">
                    {progress.levelResult
                      ? `${progress.levelResult.score}/${progress.levelResult.total}`
                      : "Thiamna teh"}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("words", "dictionary")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <Search className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Dictionary</p>
                  <p className="text-xs text-[#4E5D57]">Mizo ↔ English</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("speak", "stories")}
                className="rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] hover:border-[#1B5E4B] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <MessageSquareText className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Stories &amp; Dialogues</p>
                  <p className="text-xs text-[#2D5A4C]">AI read &amp; roleplay</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("interview", "custom")}
                className="rounded-2xl bg-[#E8F2EE] border border-[#CFE1D9] hover:border-[#1B5E4B] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between"
              >
                <Sparkles className="w-5 h-5 text-[#1B5E4B]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Custom Interview</p>
                  <p className="text-xs text-[#2D5A4C]">Any role or resume</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("speak", "tips")}
                className="rounded-2xl bg-[#F6F7F5] hover:bg-[#E8F2EE] p-4 text-left transition cursor-pointer min-h-[96px] flex flex-col justify-between col-span-2"
              >
                <Lightbulb className="w-5 h-5 text-[#B45309]" />
                <div>
                  <p className="text-sm font-semibold text-[#14211D]">Tips &amp; Tricks</p>
                  <p className="text-xs text-[#4E5D57]">Common mistakes &amp; interview tips</p>
                </div>
              </button>
            </div>
          </section>

          {/* Daily Reminder Card */}
          <section className="rounded-3xl bg-white border border-[#DFE4DE] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#14211D] flex items-center gap-2">
                  <Bell className="w-4.5 h-4.5 text-[#1B5E4B]" />
                  <span>Daily Study Reminder</span>
                </h2>
                <p className="text-xs text-[#4E5D57] mt-1">{reminderLabel}</p>
              </div>
              <button
                type="button"
                onClick={handleToggleReminder}
                className={`min-h-[40px] px-4 rounded-xl text-sm font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
                  progress.dailyReminderEnabled
                    ? "bg-[#1B5E4B] text-white"
                    : "bg-[#EEF1EC] text-[#35443E]"
                }`}
              >
                {progress.dailyReminderEnabled ? "On" : "Off"}
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 pt-4 border-t border-[#EEF1EC]">
              <label htmlFor="reminder-time" className="text-sm text-[#4E5D57]">
                Choose time
              </label>
              <input
                id="reminder-time"
                type="time"
                value={progress.dailyReminderTime}
                onChange={(e) => onUpdateReminder(progress.dailyReminderEnabled, e.target.value)}
                className="min-h-[42px] px-3 rounded-xl border border-[#DFE4DE] bg-[#F6F7F5] text-sm font-medium text-[#14211D] tabular-nums"
              />
            </div>

            <p className="mt-3 text-xs text-[#6C7B75]">
              {isOnline
                ? "All grammar lessons and words work offline too."
                : "Offline Mode — All saved lessons and words are ready."}
            </p>
          </section>

          {/* Direct Live Voice Launcher */}
          <button
            type="button"
            onClick={() => onNavigate("speak", "live")}
            className="w-full text-left rounded-3xl bg-[#E8F2EE] border border-[#CFE1D9] hover:border-[#1B5E4B] p-5 transition cursor-pointer"
          >
            <p className="text-sm font-semibold text-[#14493A] flex items-center gap-2">
              <MessageSquareText className="w-4 h-4 shrink-0" />
              <span>Start Live Voice Conversation</span>
            </p>
            <p className="text-xs text-[#2D5A4C] mt-1.5 leading-relaxed">
              Talk face-to-face with an AI friend or interviewer with live subtitles, Mizo help hints, and a score report.
            </p>
          </button>

          {/* Lifetime Unlock Card */}
          <button
            type="button"
            onClick={onOpenUnlock}
            className={`w-full text-left rounded-3xl p-5 border transition cursor-pointer ${
              progress.lifetimeUnlocked
                ? "bg-[#E8F2EE] border-[#CFE1D9] hover:border-[#1B5E4B]"
                : "bg-white border-[#DFE4DE] hover:border-[#1B5E4B]"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#14211D]">
                  {progress.lifetimeUnlocked
                    ? "Full App Unlocked (Lifetime)"
                    : "Unlock Full App (Lifetime) – Only ₹50"}
                </p>
                <p className="text-xs text-[#4E5D57] mt-1">
                  {progress.lifetimeUnlocked
                    ? "Lifetime access active · WhatsApp support available"
                    : "Free: Home, Lesson 1 & 5 words · GPay or Cash"}
                </p>
              </div>
              <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#1B5E4B] text-white whitespace-nowrap shrink-0">
                {progress.lifetimeUnlocked ? "Active" : "Unlock ₹50"}
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}

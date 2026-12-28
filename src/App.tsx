import { useEffect, useState } from "react";
import {
  BookOpen,
  Briefcase,
  Home,
  Languages,
  Lock,
  Mic,
  PenLine,
} from "lucide-react";
import { GrammarView } from "./components/GrammarView";
import { HomeView } from "./components/HomeView";
import { InterviewView } from "./components/InterviewView";
import { LevelTestModal } from "./components/LevelTestModal";
import { SpeakView } from "./components/SpeakView";
import { UnlockModal } from "./components/UnlockModal";
import {
  WelcomeLoginScreen,
  loadRegisteredUser,
  type RegisteredUser,
} from "./components/WelcomeLoginScreen";
import { WordsView } from "./components/WordsView";
import { WritingStudioView } from "./components/WritingStudioView";
import { GRAMMAR_LESSONS } from "./data/grammarData";
import { useOnlineStatus } from "./hooks/usePWA";
import type {
  AppTab,
  CustomInterview,
  DiaryEntry,
  LiveReport,
  MistakeCategory,
  UserProgress,
} from "./types";
import { stopSpeaking } from "./utils/speech";
import {
  appendMistakes,
  getTodayKey,
  loadProgress,
  recordSkillScore,
  saveProgress,
  touchStudyActivity,
} from "./utils/storage";

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "grammar", label: "Grammar", icon: BookOpen },
  { id: "words", label: "Words", icon: Languages },
  { id: "speak", label: "Speak", icon: Mic },
  { id: "write", label: "Write", icon: PenLine },
  { id: "interview", label: "Interview", icon: Briefcase },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [subTabHint, setSubTabHint] = useState<string | undefined>(undefined);
  const [subTabKey, setSubTabKey] = useState(0);
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  const [registeredUser, setRegisteredUser] = useState<RegisteredUser | null>(() =>
    loadRegisteredUser()
  );
  const [showLevelTest, setShowLevelTest] = useState(false);
  const [showUnlock, setShowUnlock] = useState(false);
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const isOnline = useOnlineStatus();
  const isUnlocked = Boolean(progress.lifetimeUnlocked);

  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Stop any playing speech when switching tabs
  useEffect(() => {
    stopSpeaking();
  }, [activeTab]);

  // Daily reminder check (works when browser tab is open and permission granted)
  useEffect(() => {
    if (!progress.dailyReminderEnabled) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      if (
        `${hh}:${mm}` === progress.dailyReminderTime &&
        now.getSeconds() < 15 &&
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        new Notification("Jacob English", {
          body: "Time for your 15-minute daily English practice! Let's learn 5 new words.",
        });
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [progress.dailyReminderEnabled, progress.dailyReminderTime]);

  const handleNavigate = (tab: AppTab, subTab?: string) => {
    if (!isUnlocked) {
      if (tab === "speak" || tab === "write" || tab === "interview") {
        setShowUnlock(true);
        return;
      }
      if (
        tab === "grammar" &&
        (subTab === "mistakes" || subTab === "exam" || subTab === "svo" || subTab === "pos")
      ) {
        setShowUnlock(true);
        return;
      }
      if (
        tab === "words" &&
        subTab &&
        subTab !== "today"
      ) {
        setShowUnlock(true);
        return;
      }
    }
    setActiveTab(tab);
    setSubTabHint(subTab);
    setSubTabKey((k) => k + 1);
    if (tab !== "grammar") {
      setSelectedLessonId(null);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleOpenLesson = (lessonId: number) => {
    if (!isUnlocked && lessonId !== 1) {
      setShowUnlock(true);
      return;
    }
    setSelectedLessonId(lessonId);
    setActiveTab("grammar");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCompleteLesson = (
    lessonId: number,
    quizScore: number,
    wrongItems: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 6);
      const completed = next.completedLessons.includes(lessonId)
        ? next.completedLessons
        : [...next.completedLessons, lessonId];
      next = recordSkillScore(next, "grammar", quizScore * 10);
      next = appendMistakes(next, wrongItems);
      return {
        ...next,
        completedLessons: completed,
        quizScores: {
          ...next.quizScores,
          [lessonId]: Math.max(next.quizScores[lessonId] ?? 0, quizScore),
        },
      };
    });
  };

  const handleScheduleWord = (wordId: string, intervalDays: number) => {
    const now = Date.now();
    const nextReviewAt = now + intervalDays * 24 * 60 * 60 * 1000;
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 1);
      next = recordSkillScore(next, "vocabulary", intervalDays >= 7 ? 90 : intervalDays >= 3 ? 75 : 60);
      return {
        ...next,
        wordReviews: {
          ...next.wordReviews,
          [wordId]: {
            learned: true,
            intervalDays,
            nextReviewAt,
            lastReviewedAt: now,
          },
        },
      };
    });
  };

  const handleToggleEssentialWord = (word: string) => {
    setProgress((prev) => {
      const key = word.toLowerCase();
      const exists = prev.essential1000Learned.some((w) => w.toLowerCase() === key);
      let next = exists ? prev : touchStudyActivity(prev, 1);
      if (!exists) next = recordSkillScore(next, "vocabulary", 85);
      return {
        ...next,
        essential1000Learned: exists
          ? prev.essential1000Learned.filter((w) => w.toLowerCase() !== key)
          : [...prev.essential1000Learned, word],
      };
    });
  };

  const handleToggleMission = (missionId: string) => {
    setProgress((prev) => {
      const exists = prev.completedMissions.includes(missionId);
      const next = exists ? prev : touchStudyActivity(prev, 5);
      return {
        ...next,
        completedMissions: exists
          ? prev.completedMissions.filter((id) => id !== missionId)
          : [...prev.completedMissions, missionId],
      };
    });
  };

  const handleCompleteShadowing = (id: string, scorePct: number) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 2);
      next = recordSkillScore(next, "pronunciation", scorePct);
      return {
        ...next,
        shadowingDone: prev.shadowingDone.includes(id)
          ? prev.shadowingDone
          : [...prev.shadowingDone, id],
      };
    });
  };

  const handleCompleteSpeakingChallenge = (
    scoreOutOf10: number,
    mistakes: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 3);
      next = recordSkillScore(next, "pronunciation", scoreOutOf10 * 10);
      next = appendMistakes(next, mistakes);
      return {
        ...next,
        speakingChallengeCount: prev.speakingChallengeCount + 1,
        lastSpeakingChallengeScore: scoreOutOf10,
      };
    });
  };

  const handleLiveReportReady = (report: LiveReport, source: string) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 5);
      next = recordSkillScore(next, "grammar", report.scores.grammar * 10);
      next = recordSkillScore(next, "pronunciation", report.scores.pronunciation * 10);
      if (source.toLowerCase().includes("interview")) {
        next = recordSkillScore(next, "interview", report.scores.confidence * 10);
      }
      next = appendMistakes(
        next,
        report.mistakes.map((m) => ({
          category: "grammar" as MistakeCategory,
          wrong: m.wrong,
          right: m.right,
          explainMz: m.mizoExplanation,
          source,
        }))
      );
      return next;
    });
  };

  const handleFinishExam = (
    examId: string,
    score: number,
    total: number,
    wrongItems: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[]
  ) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 10);
      next = recordSkillScore(next, "grammar", (score / Math.max(1, total)) * 100);
      next = appendMistakes(next, wrongItems);
      return {
        ...next,
        examAttempts: [
          { examId, score, total, date: getTodayKey() },
          ...prev.examAttempts,
        ].slice(0, 30),
      };
    });
  };

  const handleToggleMistakeMastered = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      mistakes: prev.mistakes.map((m) =>
        m.id === id ? { ...m, mastered: !m.mastered } : m
      ),
    }));
  };

  const handleDeleteMistake = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      mistakes: prev.mistakes.filter((m) => m.id !== id),
    }));
  };

  const handleCompleteRevision = (reviewedIds: string[], scorePct: number) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 4);
      next = recordSkillScore(next, "grammar", scorePct);
      return {
        ...next,
        mistakes: prev.mistakes.map((m) =>
          reviewedIds.includes(m.id) ? { ...m, reviewedCount: m.reviewedCount + 1 } : m
        ),
      };
    });
  };

  const handleSaveDiary = (entry: DiaryEntry) => {
    setProgress((prev) => ({
      ...touchStudyActivity(prev, 3),
      diaryEntries: [entry, ...prev.diaryEntries].slice(0, 100),
    }));
  };

  const handleRecordWritingMistakes = (
    mistakes: { category: MistakeCategory; wrong: string; right: string; explainMz: string; source: string }[],
    skill: "writing" | "spelling",
    scorePct: number
  ) => {
    setProgress((prev) => {
      let next = touchStudyActivity(prev, 2);
      next = recordSkillScore(next, skill, scorePct);
      next = appendMistakes(next, mistakes);
      return next;
    });
  };

  const handleToggleInterviewPracticed = (id: number) => {
    setProgress((prev) => {
      const exists = prev.practicedInterviews.includes(id);
      const next = exists ? prev : touchStudyActivity(prev, 2);
      return {
        ...next,
        practicedInterviews: exists
          ? prev.practicedInterviews.filter((x) => x !== id)
          : [...prev.practicedInterviews, id],
      };
    });
  };

  const handleSaveCustomInterview = (interview: CustomInterview) => {
    setProgress((prev) => {
      const exists = prev.savedInterviews.some((s) => s.id === interview.id);
      if (exists) return prev;
      return {
        ...prev,
        savedInterviews: [interview, ...prev.savedInterviews].slice(0, 30),
      };
    });
  };

  const handleDeleteCustomInterview = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      savedInterviews: prev.savedInterviews.filter((s) => s.id !== id),
    }));
  };

  const handleMarkPatternPracticed = (patternId: string) => {
    setProgress((prev) => {
      if (prev.practicedPatterns.includes(patternId)) return prev;
      const next = touchStudyActivity(prev, 1);
      return {
        ...next,
        practicedPatterns: [...next.practicedPatterns, patternId],
      };
    });
  };

  const handleUpdateReminder = (enabled: boolean, time: string) => {
    setProgress((prev) => ({
      ...prev,
      dailyReminderEnabled: enabled,
      dailyReminderTime: time,
    }));
  };

  const handleCompleteLevelTest = (
    result: NonNullable<UserProgress["levelResult"]>
  ) => {
    setProgress((prev) => ({ ...prev, levelResult: result }));
  };

  const handleUnlockLifetime = () => {
    setProgress((prev) => ({ ...prev, lifetimeUnlocked: true }));
  };

  const nextLessonId =
    GRAMMAR_LESSONS.find((l) => !progress.completedLessons.includes(l.id))?.id ?? 1;

  if (!registeredUser) {
    return <WelcomeLoginScreen onComplete={(user) => setRegisteredUser(user)} />;
  }

  return (
    <div className="min-h-screen bg-[#F6F7F5] text-[#14211D] flex flex-col">
      {/* Top Bar (3-zone contract on desktop, compact bar on mobile) */}
      <header className="sticky top-0 z-30 bg-[#F6F7F5]/92 backdrop-blur-md border-b border-[#DFE4DE]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <button
            type="button"
            onClick={() => handleNavigate("home")}
            className="text-lg md:text-xl font-bold font-display tracking-tight text-[#14211D] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Jacob English
          </button>

          {/* Zone 2: Desktop nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4E5D57]"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              const locked =
                !isUnlocked &&
                (item.id === "speak" || item.id === "write" || item.id === "interview");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition cursor-pointer border-b-2 inline-flex items-center gap-1 ${
                    active
                      ? "text-[#1B5E4B] border-[#1B5E4B] font-semibold"
                      : "border-transparent hover:text-[#14211D]"
                  }`}
                >
                  <span>{item.label}</span>
                  {locked && <Lock className="w-3 h-3 text-[#7A8882]" />}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => {
              if (!isUnlocked) {
                setShowUnlock(true);
                return;
              }
              if (activeTab === "home") {
                handleOpenLesson(nextLessonId);
              } else {
                setShowLevelTest(true);
              }
            }}
            className="min-h-[38px] md:min-h-[42px] px-4 rounded-xl bg-[#1B5E4B] text-white text-xs md:text-sm font-semibold hover:bg-[#14493A] active:scale-[0.98] transition cursor-pointer whitespace-nowrap shrink-0"
          >
            {!isUnlocked
              ? "Unlock ₹50"
              : activeTab === "home"
              ? `Lesson ${nextLessonId}`
              : "Level Test"}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 pb-24 md:pb-12">
        {!isOnline && (
          <div className="mb-4 rounded-2xl bg-[#FEF3C7] border border-[#FCD34D] px-4 py-2.5 text-sm text-[#92400E]">
            Offline Mode — You can still study all {GRAMMAR_LESSONS.length} Grammar lessons, 1000+ words, essays, and exams.
          </div>
        )}

        {activeTab === "home" && (
          <HomeView
            progress={progress}
            onNavigate={handleNavigate}
            onOpenLesson={handleOpenLesson}
            onOpenLevelTest={() =>
              isUnlocked ? setShowLevelTest(true) : setShowUnlock(true)
            }
            onOpenUnlock={() => setShowUnlock(true)}
            onUpdateReminder={handleUpdateReminder}
            onToggleMission={handleToggleMission}
          />
        )}

        {activeTab === "grammar" && (
          <GrammarView
            key={`grammar-${subTabKey}`}
            progress={progress}
            isUnlocked={isUnlocked}
            onRequireUnlock={() => setShowUnlock(true)}
            initialSubTab={subTabHint}
            selectedLessonId={selectedLessonId}
            onSelectLesson={setSelectedLessonId}
            onCompleteLesson={handleCompleteLesson}
            onToggleMistakeMastered={handleToggleMistakeMastered}
            onDeleteMistake={handleDeleteMistake}
            onCompleteRevision={handleCompleteRevision}
            onFinishExam={handleFinishExam}
          />
        )}

        {activeTab === "words" && (
          <WordsView
            key={`words-${subTabKey}`}
            progress={progress}
            isUnlocked={isUnlocked}
            onRequireUnlock={() => setShowUnlock(true)}
            initialSubTab={subTabHint}
            onScheduleWord={handleScheduleWord}
            onToggleEssentialWord={handleToggleEssentialWord}
          />
        )}

        {activeTab === "speak" && (
          <SpeakView
            key={`speak-${subTabKey}`}
            progress={progress}
            initialSubTab={subTabHint}
            onMarkPatternPracticed={handleMarkPatternPracticed}
            onToggleMission={handleToggleMission}
            onCompleteShadowing={handleCompleteShadowing}
            onCompleteSpeakingChallenge={handleCompleteSpeakingChallenge}
            onLiveReportReady={handleLiveReportReady}
          />
        )}

        {activeTab === "write" && (
          <WritingStudioView
            key={`write-${subTabKey}`}
            initialSubTab={subTabHint}
            diaryEntries={progress.diaryEntries}
            onSaveDiary={handleSaveDiary}
            onRecordMistakes={handleRecordWritingMistakes}
          />
        )}

        {activeTab === "interview" && (
          <InterviewView
            key={`interview-${subTabKey}`}
            progress={progress}
            initialSubTab={subTabHint}
            onTogglePracticed={handleToggleInterviewPracticed}
            onLiveReportReady={handleLiveReportReady}
            onSaveCustomInterview={handleSaveCustomInterview}
            onDeleteCustomInterview={handleDeleteCustomInterview}
          />
        )}
      </main>

      {/* Subtle desktop footer */}
      <footer className="hidden md:flex items-center justify-center gap-4 border-t border-[#DFE4DE] py-6 text-xs text-[#6C7B75]">
        <span>Jacob English · Learn English daily in 15 minutes with Mizo support · Live Voice enabled</span>
        <button
          type="button"
          onClick={() => setShowUnlock(true)}
          className="font-semibold text-[#1B5E4B] hover:underline cursor-pointer"
        >
          {isUnlocked ? "Lifetime Unlocked" : "Unlock Full App (₹50)"}
        </button>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DFE4DE] pb-safe"
      >
        <div className="grid grid-cols-6 h-15">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const locked =
              !isUnlocked &&
              (item.id === "speak" || item.id === "write" || item.id === "interview");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition cursor-pointer ${
                  active ? "text-[#1B5E4B]" : "text-[#6C7B75]"
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                {locked && (
                  <Lock className="w-2.5 h-2.5 absolute top-1.5 right-3 text-[#7A8882]" />
                )}
                <span className="text-[11px] font-medium leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {showLevelTest && (
        <LevelTestModal
          onClose={() => setShowLevelTest(false)}
          onComplete={handleCompleteLevelTest}
          onOpenLesson={handleOpenLesson}
        />
      )}

      {showUnlock && (
        <UnlockModal
          isUnlocked={isUnlocked}
          onUnlock={handleUnlockLifetime}
          onClose={() => setShowUnlock(false)}
        />
      )}
    </div>
  );
}

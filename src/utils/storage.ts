import type { MistakeCategory, MistakeRecord, SkillStats, UserProgress } from "../types";

const STORAGE_KEY = "jacob_english_progress_v1";

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const DEFAULT_SKILL_STATS: SkillStats = {
  grammar: { attempts: 0, totalPct: 0 },
  vocabulary: { attempts: 0, totalPct: 0 },
  pronunciation: { attempts: 0, totalPct: 0 },
  writing: { attempts: 0, totalPct: 0 },
  spelling: { attempts: 0, totalPct: 0 },
  interview: { attempts: 0, totalPct: 0 },
};

export const DEFAULT_PROGRESS: UserProgress = {
  completedLessons: [],
  quizScores: {},
  wordReviews: {},
  essential1000Learned: [],
  practicedInterviews: [],
  practicedPatterns: [],
  completedMissions: [],
  shadowingDone: [],
  mistakes: [],
  diaryEntries: [],
  examAttempts: [],
  speakingChallengeCount: 0,
  lastSpeakingChallengeScore: null,
  skillStats: DEFAULT_SKILL_STATS,
  streakCount: 0,
  lastStudyDate: "",
  todayMinutesDone: 0,
  todaySpeakingDone: [],
  dailyReminderTime: "19:00",
  dailyReminderEnabled: false,
  levelResult: null,
  savedInterviews: [],
  lifetimeUnlocked: false,
};

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const today = getTodayKey();
    const isNewDay = parsed.lastStudyDate && parsed.lastStudyDate !== today;
    const streakBroken =
      parsed.lastStudyDate &&
      parsed.lastStudyDate !== today &&
      parsed.lastStudyDate !== getYesterdayKey();

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      essential1000Learned: parsed.essential1000Learned ?? [],
      completedMissions: parsed.completedMissions ?? [],
      shadowingDone: parsed.shadowingDone ?? [],
      mistakes: parsed.mistakes ?? [],
      diaryEntries: parsed.diaryEntries ?? [],
      examAttempts: parsed.examAttempts ?? [],
      skillStats: {
        ...DEFAULT_SKILL_STATS,
        ...(parsed.skillStats ?? {}),
      },
      todayMinutesDone: isNewDay ? 0 : parsed.todayMinutesDone ?? 0,
      todaySpeakingDone: isNewDay ? [] : parsed.todaySpeakingDone ?? [],
      streakCount: streakBroken ? 0 : parsed.streakCount ?? 0,
      savedInterviews: parsed.savedInterviews ?? [],
      lifetimeUnlocked: Boolean(parsed.lifetimeUnlocked),
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function touchStudyActivity(
  prev: UserProgress,
  addMinutes = 0
): UserProgress {
  const today = getTodayKey();
  let nextStreak = prev.streakCount;
  if (prev.lastStudyDate !== today) {
    if (prev.lastStudyDate === getYesterdayKey()) {
      nextStreak = prev.streakCount + 1;
    } else {
      nextStreak = 1;
    }
  } else if (nextStreak === 0) {
    nextStreak = 1;
  }

  return {
    ...prev,
    lastStudyDate: today,
    streakCount: nextStreak,
    todayMinutesDone:
      prev.lastStudyDate === today
        ? Math.min(60, prev.todayMinutesDone + addMinutes)
        : Math.min(60, addMinutes),
  };
}

export function recordSkillScore(
  prev: UserProgress,
  skill: keyof SkillStats,
  scorePct: number
): UserProgress {
  const safePct = Math.max(0, Math.min(100, Math.round(scorePct)));
  const current = prev.skillStats[skill] || { attempts: 0, totalPct: 0 };
  return {
    ...prev,
    skillStats: {
      ...prev.skillStats,
      [skill]: {
        attempts: current.attempts + 1,
        totalPct: current.totalPct + safePct,
      },
    },
  };
}

export function appendMistakes(
  prev: UserProgress,
  incoming: {
    category: MistakeCategory;
    wrong: string;
    right: string;
    explainMz: string;
    source: string;
  }[]
): UserProgress {
  if (incoming.length === 0) return prev;
  const existingKeys = new Set(
    prev.mistakes.map((m) => `${m.category}:${m.wrong.trim().toLowerCase()}->${m.right.trim().toLowerCase()}`)
  );
  const newItems: MistakeRecord[] = [];
  for (const item of incoming) {
    if (!item.wrong?.trim() || !item.right?.trim()) continue;
    const key = `${item.category}:${item.wrong.trim().toLowerCase()}->${item.right.trim().toLowerCase()}`;
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);
    newItems.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      category: item.category,
      wrong: item.wrong.trim(),
      right: item.right.trim(),
      explainMz: item.explainMz.trim(),
      source: item.source,
      createdAt: Date.now(),
      reviewedCount: 0,
      mastered: false,
    });
  }
  if (newItems.length === 0) return prev;
  return {
    ...prev,
    mistakes: [...newItems, ...prev.mistakes].slice(0, 200),
  };
}

export function getSkillAverages(stats: SkillStats): {
  skill: keyof SkillStats;
  labelMz: string;
  avg: number | null;
  attempts: number;
}[] {
  const labels: Record<keyof SkillStats, string> = {
    grammar: "Grammar",
    vocabulary: "Vocabulary",
    pronunciation: "Pronunciation",
    writing: "Writing",
    spelling: "Spelling",
    interview: "Interview",
  };
  return (Object.keys(labels) as (keyof SkillStats)[]).map((skill) => {
    const s = stats[skill] || { attempts: 0, totalPct: 0 };
    return {
      skill,
      labelMz: labels[skill],
      avg: s.attempts > 0 ? Math.round(s.totalPct / s.attempts) : null,
      attempts: s.attempts,
    };
  });
}

export type AppTab = "home" | "grammar" | "words" | "speak" | "write" | "interview";

export interface GrammarExample {
  en: string;
  mz: string;
}

export interface GrammarMistake {
  wrong: string;
  right: string;
  reasonMz: string;
}

export interface GrammarQuizQuestion {
  q: string;
  qMz?: string;
  options: string[];
  answer: number;
  explainMz: string;
}

export type TokenRole =
  | "S"
  | "V"
  | "O"
  | "Adj"
  | "Place"
  | "Time"
  | "Noun"
  | "Pronoun"
  | "Verb"
  | "Adjective"
  | "Adverb"
  | "Preposition"
  | "Conjunction"
  | "Interjection"
  | "Other";

export interface ColorToken {
  text: string;
  role: TokenRole;
}

export interface GrammarLesson {
  id: number;
  title: string;
  titleMz: string;
  level: "Easy" | "Medium" | "Advanced";
  ruleSummary: string;
  explanationMz: string;
  keyWords: { en: string; mz: string }[];
  examples: GrammarExample[];
  commonMistakes: GrammarMistake[];
  quiz: GrammarQuizQuestion[];
  colorBreakdown?: { tokens: ColorToken[]; mz: string };
}

export interface DailyWord {
  id: string;
  day: number;
  word: string;
  pronunciation: string;
  partOfSpeech: string;
  mizo: string;
  exampleEn: string;
  exampleMz: string;
}

export interface DictionaryEntry {
  word: string;
  pronunciation: string;
  partOfSpeech: string;
  mizo: string;
  exampleEn: string;
  exampleMz: string;
}

export interface SentencePattern {
  id: string;
  pattern: string;
  mizoMeaning: string;
  tipMz: string;
  builderEndings: { en: string; mz: string }[];
  examples: { en: string; mz: string }[];
}

export interface ListeningItem {
  id: string;
  text: string;
  mizo: string;
  tipMz: string;
}

export type InterviewCategory = "Hostel" | "College" | "Job";

export interface InterviewQuestion {
  id: number;
  category: InterviewCategory;
  question: string;
  questionMz: string;
  answer: string;
  answerMz: string;
  tipMz: string;
}

export interface MistakeTip {
  id: string;
  wrong: string;
  right: string;
  wrongMz: string;
  explainMz: string;
}

export interface LevelQuestion {
  id: number;
  question: string;
  options: string[];
  answer: number;
  explainMz: string;
}

export interface WordReviewState {
  learned: boolean;
  intervalDays: number;
  nextReviewAt: number;
  lastReviewedAt: number;
}

export type MistakeCategory = "grammar" | "vocabulary" | "pronunciation" | "spelling";

export interface MistakeRecord {
  id: string;
  category: MistakeCategory;
  wrong: string;
  right: string;
  explainMz: string;
  source: string;
  createdAt: number;
  reviewedCount: number;
  mastered: boolean;
}

export interface DiaryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  text: string;
  corrected: string;
  mizoFeedback: string;
  score: number;
}

export interface ExamAttempt {
  examId: string;
  score: number;
  total: number;
  date: string;
}

export interface SkillStats {
  grammar: { attempts: number; totalPct: number };
  vocabulary: { attempts: number; totalPct: number };
  pronunciation: { attempts: number; totalPct: number };
  writing: { attempts: number; totalPct: number };
  spelling: { attempts: number; totalPct: number };
  interview: { attempts: number; totalPct: number };
}

export interface UserProgress {
  completedLessons: number[];
  quizScores: Record<number, number>;
  wordReviews: Record<string, WordReviewState>;
  essential1000Learned: string[]; // word strings
  practicedInterviews: number[];
  practicedPatterns: string[];
  completedMissions: string[]; // mission IDs
  shadowingDone: string[]; // shadowing IDs
  mistakes: MistakeRecord[];
  diaryEntries: DiaryEntry[];
  examAttempts: ExamAttempt[];
  speakingChallengeCount: number;
  lastSpeakingChallengeScore: number | null;
  skillStats: SkillStats;
  streakCount: number;
  lastStudyDate: string; // YYYY-MM-DD
  todayMinutesDone: number;
  todaySpeakingDone: string[];
  dailyReminderTime: string; // "19:00"
  dailyReminderEnabled: boolean;
  levelResult: { score: number; total: number; labelMz: string; recommendedLesson: number } | null;
  savedInterviews: CustomInterview[];
  lifetimeUnlocked?: boolean;
}

export interface CustomInterviewQuestion {
  q: string;
  focus: string;
  sampleAnswer: string;
  tipMz: string;
}

export interface CustomInterview {
  id: string;
  title: string;
  interviewType: string;
  jobRole: string;
  organization: string;
  topic: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  durationMinutes: number;
  personality: "formal" | "friendly";
  interviewerRole: string;
  greeting: string;
  summaryNote: string;
  questions: CustomInterviewQuestion[];
  documentSummary?: string;
  createdAt: number;
  lastPracticedAt?: number;
}

export interface WritingCorrectionResponse {
  isGood: boolean;
  corrected: string;
  mizoTranslation: string;
  overallMizoFeedback: string;
  mistakes: { wrong: string; right: string; mizoExplanation: string }[];
}

export type PartOfSpeechId =
  | "Noun"
  | "Pronoun"
  | "Verb"
  | "Adjective"
  | "Adverb"
  | "Preposition"
  | "Conjunction"
  | "Interjection";

export interface PartOfSpeechModule {
  id: PartOfSpeechId;
  mizoName: string;
  meaningMz: string;
  colorClass: string;
  colorSentence: ColorToken[];
  colorSentenceMz: string;
  examples: { word: string; en: string; mz: string }[];
  identifySentence: { words: string[]; targetIndexes: number[]; mz: string };
  quiz: GrammarQuizQuestion[];
}

export interface SvoPracticeItem {
  id: string;
  pattern: "S + V" | "S + V + O" | "S + V + Adjective" | "S + V + O + Place + Time";
  mz: string;
  tokens: { text: string; role: "S" | "V" | "O" | "Adj" | "Place" | "Time" }[];
}

export interface LiveReport {
  overallMizoSummary: string;
  scores: {
    grammar: number;
    pronunciation: number;
    confidence: number;
  };
  mistakes: { wrong: string; right: string; mizoExplanation: string }[];
  correctSentences: { en: string; mz: string }[];
  newWords: { word: string; mizo: string }[];
}

export interface CameraTranslateResult {
  extractedText: string;
  mizoTranslation: string;
  summaryNoteMz: string;
  difficultWords: {
    word: string;
    pronunciation: string;
    mizo: string;
    explanationMz: string;
  }[];
}

export interface BodyLanguageResult {
  eyeContact: number;
  facialExpression: number;
  posture: number;
  confidence: number;
  overallFeedbackMz: string;
  tipsMz: string[];
}

export interface SpeakingChallengeResult {
  overallScore: number;
  grammarScore: number;
  fluencyScore: number;
  vocabularyScore: number;
  overallMizoFeedback: string;
  correctedVersion: string;
  correctedMizo: string;
  mistakes: { wrong: string; right: string; mizoExplanation: string }[];
  betterWords: { basic: string; better: string; mizo: string }[];
}

export interface WritingModeResult {
  isGood: boolean;
  score: number;
  corrected: string;
  mizoTranslation: string;
  overallMizoFeedback: string;
  mistakes: { wrong: string; right: string; category: string; mizoExplanation: string }[];
  tipsMz: string[];
}

export interface EssentialWord {
  rank: number;
  word: string;
  pronunciation: string;
  mizo: string;
  exampleEn: string;
  exampleMz: string;
  category: string;
}

export interface ExamQuestion {
  id: string;
  section: string;
  q: string;
  options: string[];
  answer: number;
  explainMz: string;
  category: MistakeCategory;
}

export interface ExamPaper {
  id: "college" | "mpsc" | "ssc";
  title: string;
  subtitleMz: string;
  durationMinutes: number;
  questions: ExamQuestion[];
}

export interface RealLifeMission {
  id: string;
  title: string;
  titleMz: string;
  placeMz: string;
  taskMz: string;
  scriptEn: string;
  scriptMz: string;
  tipMz: string;
}

export interface ShadowingItem {
  id: string;
  text: string;
  mizo: string;
  rhythmTipMz: string;
  focusWords: string[];
}

export interface SentenceWritePrompt {
  id: string;
  hintMz: string;
  words: string[];
  sampleEn: string;
  sampleMz: string;
}

export interface EssayTopic {
  id: number;
  title: string;
  titleMz: string;
  introduction: string;
  body: string;
  conclusion: string;
  mizoExplain: string;
  keyVocab: { en: string; mz: string }[];
}

export interface FormalInformalPair {
  id: number;
  situation: string;
  situationMz: string;
  informal: string;
  formal: string;
  tipMz: string;
}

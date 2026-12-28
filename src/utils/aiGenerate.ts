export type GenerateLevel = "Easy" | "Medium" | "Advanced";

export type GenerateContentType =
  | "grammar_lesson"
  | "grammar_quiz"
  | "svo_sentences"
  | "pos_exercises"
  | "vocabulary"
  | "sentences"
  | "story"
  | "dialogue"
  | "speaking_practice"
  | "listening_practice"
  | "writing_topics"
  | "essay"
  | "letter"
  | "spelling_exercises"
  | "test"
  | "interview_questions"
  | "interview_tips";

export interface GenerateContentRequest {
  contentType: GenerateContentType;
  topic: string;
  level: GenerateLevel;
  quantity: number;
  context?: string;
  previousItems?: string[];
}

import { fetchAIWithResilience } from "./aiClient";
import { getOfflineContentFallback } from "../data/offlineBank";

export async function generateAIContent<T>(
  req: GenerateContentRequest
): Promise<T> {
  const hasPrevious = Array.isArray(req.previousItems) && req.previousItems.length > 0;
  return fetchAIWithResilience<T>({
    endpoint: "/api/generate-content",
    body: req as unknown as Record<string, unknown>,
    cacheNamespace: `gen_${req.contentType}`,
    cacheKeyData: {
      contentType: req.contentType,
      topic: req.topic,
      level: req.level,
      quantity: req.quantity,
      context: req.context,
      previousItems: hasPrevious ? req.previousItems?.slice(-8) : [],
    },
    bypassCache: hasPrevious,
    fallback: () => getOfflineContentFallback<T>(req),
  });
}

export interface GeneratedStory {
  id?: string;
  title: string;
  level: string;
  paragraphs: string[];
  moral: string;
  vocab: { word: string; mizo: string }[];
  questions: { q: string; options: string[]; answer: number; explainMz: string }[];
}

export interface GeneratedDialogue {
  id?: string;
  title: string;
  setting: string;
  lines: { speaker: string; text: string; noteMz?: string }[];
  keyPhrases: { phrase: string; mizo: string }[];
  practicePrompt: string;
}

export interface GeneratedLetter {
  id?: string;
  title: string;
  subject: string;
  tone: string;
  body: string;
  keyPhrases: { en: string; mz: string }[];
  tipMz: string;
}

export interface GeneratedSpeakingItem {
  id?: string;
  title: string;
  prompt: string;
  mz: string;
  sampleScript: string;
  tipMz: string;
}

export interface GeneratedSentenceItem {
  id?: string;
  en: string;
  mz: string;
  tipMz: string;
}

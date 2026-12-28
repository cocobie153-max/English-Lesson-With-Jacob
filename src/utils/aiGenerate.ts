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

export async function generateAIContent<T>(
  req: GenerateContentRequest
): Promise<T> {
  const res = await fetch("/api/generate-content", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Could not generate content. Please try again.");
  }
  return data as T;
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

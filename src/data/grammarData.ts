import { FOUNDATION_LESSONS_2_TO_10 } from "./grammarFoundation";
import { GRAMMAR_PART_1 } from "./grammarPart1";
import { GRAMMAR_PART_2 } from "./grammarPart2";
import { GRAMMAR_PART_3 } from "./grammarPart3";
import type { GrammarLesson } from "../types";

// Lesson 1: I am, He is, She is, They are
// Lessons 2–10: Noun, Pronoun, Verb, S+V, S+V+O, Adjective, Adverb, Preposition, Conjunction & Interjection
// Lessons 11–39: Questions, Negatives, Articles, Tenses, Modals, WH-words, Connectors, Present Perfect, Polite English
const REMAINING_LESSONS: GrammarLesson[] = [
  ...GRAMMAR_PART_1.slice(1), // Old lessons 2–10 (9 lessons)
  ...GRAMMAR_PART_2,          // Old lessons 11–20 (10 lessons)
  ...GRAMMAR_PART_3,          // Old lessons 21–30 (10 lessons)
].map((lesson, idx) => ({
  ...lesson,
  id: 11 + idx,
}));

export const GRAMMAR_LESSONS: GrammarLesson[] = [
  GRAMMAR_PART_1[0],
  ...FOUNDATION_LESSONS_2_TO_10,
  ...REMAINING_LESSONS,
];

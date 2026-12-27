import type { EssentialWord } from "../types";
import { ESSENTIAL_PART_1 } from "./essential1000Part1";
import { ESSENTIAL_PART_2_RAW } from "./essential1000Part2";
import { ALL_DICTIONARY } from "./wordsData";

// Combine and deduplicate (case-insensitive) to build the complete ranked high-frequency Essential 1000 list
function buildEssentialList(): EssentialWord[] {
  const seen = new Set<string>();
  const out: EssentialWord[] = [];

  const pushUnique = (item: EssentialWord) => {
    const key = item.word.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push({
      ...item,
      rank: out.length + 1,
    });
  };

  for (const w of ESSENTIAL_PART_1) pushUnique(w);
  for (const w of ESSENTIAL_PART_2_RAW) pushUnique(w);
  for (const d of ALL_DICTIONARY) {
    pushUnique({
      rank: out.length + 1,
      word: d.word,
      pronunciation: d.pronunciation,
      mizo: d.mizo,
      category: d.partOfSpeech || "Dictionary",
      exampleEn: d.exampleEn,
      exampleMz: d.exampleMz,
    });
  }

  return out;
}

export const ESSENTIAL_WORDS: EssentialWord[] = buildEssentialList();
export const ESSENTIAL_CATEGORIES = [
  "All",
  "Basics",
  "Time",
  "Numbers",
  "Verbs",
  "People",
  "Food & Home",
  "College & Work",
  "Adjectives",
  "Places & Travel",
  "Nature & Health",
  "Values & Ideas",
  "Daily Actions",
  "Useful Words",
  "Everyday",
];

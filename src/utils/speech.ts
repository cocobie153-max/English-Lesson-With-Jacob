export function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking(): void {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakText(text: string, slow = false): void {
  if (!canSpeak() || !text.trim()) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = slow ? 0.68 : 0.94;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang === "en-IN") ||
      voices.find((v) => v.lang === "en-GB") ||
      voices.find((v) => v.lang.startsWith("en-US")) ||
      voices.find((v) => v.lang.startsWith("en"));

    if (preferred) {
      utterance.voice = preferred;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore synthesis errors
  }
}

export function normalizeEnglish(str: string): string[] {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, "")
    .split(/\s+/)
    .filter(Boolean);
}

export function computeWordMatch(
  target: string,
  spoken: string
): { score: number; matched: { word: string; ok: boolean }[] } {
  const targetWords = normalizeEnglish(target);
  const spokenWords = normalizeEnglish(spoken);
  if (targetWords.length === 0) return { score: 0, matched: [] };

  const spokenSet = new Set(spokenWords);
  let hits = 0;
  const matched = targetWords.map((word) => {
    const ok = spokenSet.has(word);
    if (ok) hits += 1;
    return { word, ok };
  });

  return {
    score: Math.round((hits / targetWords.length) * 100),
    matched,
  };
}

import { useState } from "react";
import { BookOpen, CheckCircle2, MessageSquare, XCircle } from "lucide-react";
import {
  generateAIContent,
  type GeneratedDialogue,
  type GeneratedStory,
} from "../utils/aiGenerate";
import { AIGeneratePanel } from "./AIGeneratePanel";
import { AudioButtons } from "./AudioButtons";
import { VoicePracticeBox } from "./VoicePracticeBox";

const STARTER_STORY: GeneratedStory = {
  id: "starter-story-1",
  title: "The Rainy Bus Stop",
  level: "Easy",
  paragraphs: [
    "It was a rainy evening in Aizawl. Jacob waited at the bus stop after college. He had no umbrella, and his books were getting wet.",
    "An elderly man standing beside him smiled and opened a large black umbrella. 'Please share my umbrella,' the man said kindly. Jacob thanked him politely.",
    "While they waited, they talked about college, family, and the weather. When the bus finally arrived, Jacob helped the man step inside safely.",
  ],
  moral: "Small acts of kindness make every difficult day brighter.",
  vocab: [
    { word: "umbrella", mizo: "nihliap" },
    { word: "elderly", mizo: "upa tawh, kum upa" },
    { word: "politely", mizo: "hawihhawm takin" },
    { word: "kindness", mizo: "ngilneihna, khawngaihna" },
  ],
  questions: [
    {
      q: "Why did Jacob get wet at the bus stop?",
      options: [
        "He forgot his umbrella",
        "He jumped in the rain",
        "The bus window was open",
        "He was washing his books",
      ],
      answer: 0,
      explainMz: "The story says he had no umbrella while waiting in the rain.",
    },
    {
      q: "What did the elderly man do for Jacob?",
      options: [
        "He gave him a book",
        "He shared his umbrella",
        "He drove him home",
        "He bought him tea",
      ],
      answer: 1,
      explainMz: "He said, 'Please share my umbrella.' (nihliap hman rual)",
    },
  ],
};

const STARTER_DIALOGUE: GeneratedDialogue = {
  id: "starter-dialogue-1",
  title: "Ordering Tea and Snacks",
  setting: "At a small local cafe",
  lines: [
    { speaker: "Staff", text: "Good afternoon! What would you like to order?" },
    { speaker: "Jacob", text: "Hello! Can I have one cup of milk tea, please?" },
    { speaker: "Staff", text: "Sure. Would you like anything to eat with your tea?" },
    { speaker: "Jacob", text: "Yes, two samosas, please. How much is the total?" },
    { speaker: "Staff", text: "That will be fifty rupees altogether." },
    { speaker: "Jacob", text: "Here you go. Thank you very much!" },
  ],
  keyPhrases: [
    { phrase: "Can I have ... please?", mizo: "... ka nei thei ang em?" },
    { phrase: "How much is the total?", mizo: "A vaiin engzat nge?" },
    { phrase: "Here you go.", mizo: "Kha le / He lai hi." },
  ],
  practicePrompt: "Read Jacob's lines aloud, then try ordering your own favorite snack and drink.",
};

export function StoriesDialoguesView() {
  const [subMode, setSubMode] = useState<"stories" | "dialogues">("stories");

  // Stories state
  const [aiStories, setAiStories] = useState<GeneratedStory[]>([]);
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [storyAnswers, setStoryAnswers] = useState<Record<string, number>>({});

  // Dialogues state
  const [aiDialogues, setAiDialogues] = useState<GeneratedDialogue[]>([]);
  const [dialogueLoading, setDialogueLoading] = useState(false);
  const [dialogueError, setDialogueError] = useState<string | null>(null);

  const stories = [...aiStories, STARTER_STORY];
  const dialogues = [...aiDialogues, STARTER_DIALOGUE];

  const handleGenerateStories = async ({
    topic,
    level,
    quantity,
    mode,
  }: {
    topic: string;
    level: "Easy" | "Medium" | "Advanced";
    quantity: number;
    mode: "fresh" | "more" | "different";
  }) => {
    setStoryLoading(true);
    setStoryError(null);
    try {
      const data = await generateAIContent<{ items: GeneratedStory[] }>({
        contentType: "story",
        topic: topic || "Everyday inspiring story in Mizoram or college life",
        level,
        quantity,
        previousItems: stories.map((s) => s.title),
      });
      const stamped = (data.items || []).map((s, idx) => ({
        ...s,
        id: `ai-story-${Date.now()}-${idx}`,
      }));
      setAiStories((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : "Could not generate stories.");
    } finally {
      setStoryLoading(false);
    }
  };

  const handleGenerateDialogues = async ({
    topic,
    level,
    quantity,
    mode,
  }: {
    topic: string;
    level: "Easy" | "Medium" | "Advanced";
    quantity: number;
    mode: "fresh" | "more" | "different";
  }) => {
    setDialogueLoading(true);
    setDialogueError(null);
    try {
      const data = await generateAIContent<{ items: GeneratedDialogue[] }>({
        contentType: "dialogue",
        topic: topic || "Real-life conversation between two people",
        level,
        quantity,
        previousItems: dialogues.map((d) => d.title),
      });
      const stamped = (data.items || []).map((d, idx) => ({
        ...d,
        id: `ai-dialogue-${Date.now()}-${idx}`,
      }));
      setAiDialogues((prev) => (mode === "more" ? [...stamped, ...prev] : stamped));
    } catch (err) {
      setDialogueError(err instanceof Error ? err.message : "Could not generate dialogues.");
    } finally {
      setDialogueLoading(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center gap-1.5 p-1 bg-[#EEF1EC] rounded-2xl w-fit">
        <button
          type="button"
          onClick={() => setSubMode("stories")}
          className={`px-4 min-h-[40px] rounded-xl text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
            subMode === "stories" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Stories ({stories.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode("dialogues")}
          className={`px-4 min-h-[40px] rounded-xl text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer transition ${
            subMode === "dialogues" ? "bg-white text-[#14211D] shadow-xs" : "text-[#4E5D57]"
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>Dialogues ({dialogues.length})</span>
        </button>
      </div>

      {subMode === "stories" ? (
        <div className="space-y-4">
          <AIGeneratePanel
            title="AI Story Generator"
            description="Generate short English stories with vocabulary & comprehension questions"
            placeholder="e.g. A funny day at college, traveling by train, helping a friend..."
            suggestions={["College friendship", "First job day", "Mountain trip", "Honest student"]}
            quantityOptions={[1, 2, 3]}
            defaultQuantity={1}
            quantityLabel="Stories"
            defaultOpen={aiStories.length === 0}
            loading={storyLoading}
            error={storyError}
            hasGenerated={aiStories.length > 0}
            onGenerate={handleGenerateStories}
            onClear={() => setAiStories([])}
          />

          {stories.map((story) => {
            const sKey = story.id || story.title;
            const fullText = story.paragraphs.join(" ");
            return (
              <article
                key={sKey}
                className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1B5E4B]">
                      {story.id?.startsWith("ai-") ? "AI Generated · " : "Starter · "}
                      {story.level}
                    </p>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#14211D] mt-0.5">
                      {story.title}
                    </h2>
                  </div>
                  <AudioButtons text={fullText} compact label="Read Story" />
                </div>

                <div className="space-y-3 text-sm sm:text-base leading-relaxed text-[#22302B]">
                  {story.paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>

                <div className="rounded-2xl bg-[#E8F2EE] p-4 text-sm text-[#14493A]">
                  <strong>Moral:</strong> {story.moral}
                </div>

                {story.vocab.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {story.vocab.map((v) => (
                      <span
                        key={v.word}
                        className="px-3 py-1.5 rounded-xl bg-[#F6F7F5] text-xs text-[#35443E]"
                      >
                        <strong>{v.word}</strong> = {v.mizo}
                      </span>
                    ))}
                  </div>
                )}

                {story.questions.length > 0 && (
                  <div className="pt-3 border-t border-[#EEF1EC] space-y-3">
                    <h3 className="text-sm font-bold text-[#14211D]">Quick Check</h3>
                    {story.questions.map((q, qi) => {
                      const ansKey = `${sKey}-${qi}`;
                      const picked = storyAnswers[ansKey];
                      return (
                        <div key={qi} className="rounded-2xl bg-[#F6F7F5] p-4 space-y-2">
                          <p className="text-sm font-semibold text-[#14211D]">
                            {qi + 1}. {q.q}
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {q.options.map((opt, oi) => {
                              const chosen = picked === oi;
                              const isRight = oi === q.answer;
                              let cls = "bg-white border-[#DFE4DE] text-[#14211D] hover:bg-[#E8F2EE]";
                              if (picked !== undefined) {
                                if (isRight) cls = "bg-[#E8F2EE] border-[#1B5E4B] text-[#14493A]";
                                else if (chosen) cls = "bg-[#FEE4E2] border-[#B42318] text-[#7A271A]";
                              }
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={picked !== undefined}
                                  onClick={() => setStoryAnswers((p) => ({ ...p, [ansKey]: oi }))}
                                  className={`min-h-[42px] px-3 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default ${cls}`}
                                >
                                  <span>{opt}</span>
                                  {picked !== undefined && isRight && (
                                    <CheckCircle2 className="w-4 h-4 text-[#1B5E4B] shrink-0" />
                                  )}
                                  {picked !== undefined && chosen && !isRight && (
                                    <XCircle className="w-4 h-4 text-[#B42318] shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          {picked !== undefined && (
                            <p className="text-xs text-[#35443E]">{q.explainMz}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <AIGeneratePanel
            title="AI Dialogue Generator"
            description="Generate realistic conversations for any place or situation"
            placeholder="e.g. At a doctor clinic, job interview phone call, hotel check-in..."
            suggestions={["Doctor visit", "Asking directions", "Bank account", "Roommate chat"]}
            quantityOptions={[1, 2, 3]}
            defaultQuantity={1}
            quantityLabel="Dialogues"
            defaultOpen={aiDialogues.length === 0}
            loading={dialogueLoading}
            error={dialogueError}
            hasGenerated={aiDialogues.length > 0}
            onGenerate={handleGenerateDialogues}
            onClear={() => setAiDialogues([])}
          />

          {dialogues.map((d) => {
            const dKey = d.id || d.title;
            const scriptText = d.lines.map((l) => `${l.speaker}: ${l.text}`).join(" ");
            return (
              <article
                key={dKey}
                className="rounded-3xl bg-white border border-[#DFE4DE] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1B5E4B]">
                      {d.id?.startsWith("ai-") ? "AI Generated · " : "Starter · "}
                      {d.setting}
                    </p>
                    <h2 className="text-xl font-bold text-[#14211D] mt-0.5">{d.title}</h2>
                  </div>
                  <AudioButtons text={scriptText} compact label="Play Dialogue" />
                </div>

                <div className="space-y-2.5">
                  {d.lines.map((line, i) => (
                    <div
                      key={i}
                      className={`rounded-2xl p-3.5 flex items-start justify-between gap-3 ${
                        i % 2 === 0 ? "bg-[#F6F7F5]" : "bg-[#E8F2EE]/80"
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-[#1B5E4B]">{line.speaker}</p>
                        <p className="text-sm sm:text-base font-medium text-[#14211D] mt-0.5">
                          {line.text}
                        </p>
                        {line.noteMz && (
                          <p className="text-xs text-[#4E5D57] mt-0.5">{line.noteMz}</p>
                        )}
                      </div>
                      <AudioButtons text={line.text} compact label="" />
                    </div>
                  ))}
                </div>

                {d.keyPhrases.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {d.keyPhrases.map((k) => (
                      <span
                        key={k.phrase}
                        className="px-3 py-1.5 rounded-xl bg-[#F6F7F5] text-xs text-[#35443E]"
                      >
                        <strong>{k.phrase}</strong> = {k.mizo}
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-xs text-[#4E5D57]">{d.practicePrompt}</p>
                <VoicePracticeBox
                  targetText={d.lines[1]?.text || d.lines[0]?.text || ""}
                  titleMz="Read one line aloud to practice speaking"
                />
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

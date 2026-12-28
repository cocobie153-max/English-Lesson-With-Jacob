import express from "express";
import dotenv from "dotenv";
import http from "http";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenAI, Modality, type LiveServerMessage } from "@google/genai";
import { WebSocketServer, type WebSocket } from "ws";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

// Standard server-side client for Interactions API
function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

// Module-scope Live API client (v1beta required for BidiGenerateContent)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Automatic fallback chain using active, supported models:
// Tries gemini-helium first, then falls back to gemini-3.5-flash-lite on errors or 429 rate limits.
const MODEL_FALLBACK_CHAIN = [
  "gemini-helium",
  "gemini-3.5-flash-lite",
] as const;

type FallbackModelName = (typeof MODEL_FALLBACK_CHAIN)[number];

interface FallbackInteractionParams {
  input: unknown;
  system_instruction?: string;
  response_format?: Record<string, unknown>;
  thinking_level?: "minimal" | "low" | "medium" | "high";
  store?: boolean;
}

// Per-process cooldown map so a rate-limited model is skipped briefly instead of adding latency
const modelCooldownUntil = new Map<string, number>();

function isRateLimitError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429") || msg.toLowerCase().includes("quota");
}

function buildGenerationConfig(
  model: FallbackModelName,
  thinkingLevel?: "minimal" | "low" | "medium" | "high"
): Record<string, unknown> | undefined {
  if (!thinkingLevel) return undefined;
  if (model === "gemini-3.5-flash-lite" && thinkingLevel === "low") {
    return { thinking_level: "minimal" };
  }
  return { thinking_level: thinkingLevel };
}

async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: FallbackInteractionParams
): Promise<{ interaction: { output_text?: string }; modelUsed: string }> {
  const now = Date.now();
  const candidates = MODEL_FALLBACK_CHAIN.filter(
    (m) => (modelCooldownUntil.get(m) || 0) <= now
  );
  const orderedModels: readonly FallbackModelName[] =
    candidates.length > 0 ? candidates : MODEL_FALLBACK_CHAIN;

  let lastError: unknown = null;

  for (const model of orderedModels) {
    try {
      const generationConfig = buildGenerationConfig(model, params.thinking_level);
      const reqPayload: Record<string, unknown> = {
        model,
        store: params.store ?? false,
        input: params.input,
      };
      if (params.system_instruction) {
        reqPayload.system_instruction = params.system_instruction;
      }
      if (generationConfig) {
        reqPayload.generation_config = generationConfig;
      }
      if (params.response_format) {
        reqPayload.response_format = params.response_format;
      }

      const interaction = await ai.interactions.create(
        reqPayload as unknown as Parameters<typeof ai.interactions.create>[0]
      );
      const text = (interaction as { output_text?: string }).output_text?.trim();
      if (!text) {
        throw new Error(`Empty output from ${model}`);
      }
      return {
        interaction: interaction as { output_text?: string },
        modelUsed: model,
      };
    } catch (err) {
      lastError = err;
      const reason = err instanceof Error ? err.message : String(err);
      if (isRateLimitError(err)) {
        modelCooldownUntil.set(model, Date.now() + 60_000);
        console.warn(`[AI Fallback] ${model} hit 429/rate-limit; cooling down 60s and trying next model.`);
      } else {
        console.warn(`[AI Fallback] ${model} failed (${reason.slice(0, 140)}); trying next model.`);
      }
    }
  }

  throw lastError || new Error("All AI models in fallback chain failed.");
}

function mapGeminiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes("GEMINI_API_KEY is not configured") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 503,
      message: "AI key is not configured yet. Check Settings > Secrets.",
    };
  }
  if (isRateLimitError(error)) {
    return {
      status: 429,
      message: "All AI models are temporarily busy. Please try again shortly.",
    };
  }
  return {
    status: 500,
    message: "Temporary AI connection issue. Please try again.",
  };
}

const SCENARIO_PROMPTS: Record<string, { title: string; role: string; starter: string }> = {
  shop: {
    title: "In a shop",
    role: "a friendly shopkeeper in a local store",
    starter: "Hello! Welcome to my shop. How can I help you today?",
  },
  college: {
    title: "In college",
    role: "a friendly college classmate on campus",
    starter: "Hi there! Are you new to this college? What is your name?",
  },
  friends: {
    title: "With friends",
    role: "a warm, cheerful friend chatting over tea",
    starter: "Hey friend! Good to see you today. How are you doing?",
  },
  travelling: {
    title: "Travelling",
    role: "a helpful travel guide at a bus or train station",
    starter: "Hello! Where are you travelling to today?",
  },
  help: {
    title: "Asking for help",
    role: "a kind local person happy to help with directions or daily problems",
    starter: "Hi! You look like you need some help. What can I do for you?",
  },
};

interface CustomSessionConfig {
  title: string;
  interviewType: string;
  jobRole: string;
  organization: string;
  topic: string;
  difficulty: string;
  durationMinutes: number;
  personality: "formal" | "friendly";
  interviewerRole: string;
  greeting: string;
  documentSummary?: string;
  questions: { q: string; focus?: string }[];
  createdAt: number;
}

const customSessions = new Map<string, CustomSessionConfig>();

function pruneCustomSessions() {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, cfg] of customSessions.entries()) {
    if (cfg.createdAt < cutoff) customSessions.delete(id);
  }
  if (customSessions.size > 200) {
    const keys = Array.from(customSessions.keys()).slice(0, customSessions.size - 200);
    for (const k of keys) customSessions.delete(k);
  }
}

function pickLiveVoice(mode: string, gender: string, interviewStyle: string): string {
  const isFemale = gender === "female";
  if ((mode === "interview" || mode === "custom_interview") && interviewStyle === "real") {
    return isFemale ? "Kore" : "Charon";
  }
  if (mode === "custom_interview" && interviewStyle === "formal") {
    return isFemale ? "Kore" : "Charon";
  }
  return isFemale ? "Zephyr" : "Puck";
}

function buildLiveSystemInstruction(params: {
  mode: string;
  scenario: string;
  interviewType: string;
  interviewStyle: string;
  gender: string;
  customConfig?: CustomSessionConfig | null;
}): { systemInstruction: string; voiceName: string; starterPrompt: string } {
  const { mode, scenario, interviewType, interviewStyle, gender, customConfig } = params;

  if (mode === "custom_interview" && customConfig) {
    const isFormal = customConfig.personality === "formal";
    const voiceName = pickLiveVoice("custom_interview", gender, customConfig.personality);
    const questionList = customConfig.questions
      .slice(0, 14)
      .map((item, idx) => `${idx + 1}. ${item.q}${item.focus ? ` (focus: ${item.focus})` : ""}`)
      .join("\n");

    const paceNote =
      customConfig.difficulty === "Beginner"
        ? "Use very simple, slow, clear English with short sentences."
        : customConfig.difficulty === "Advanced"
        ? "Use clear, professional English appropriate for a competitive or senior panel interview, while keeping your speaking pace steady and understandable."
        : "Use clear, natural everyday professional English at a moderate, easy-to-follow pace.";

    return {
      voiceName,
      systemInstruction:
        `You are playing ${customConfig.interviewerRole || "an experienced interviewer"} conducting a live face-to-face ${customConfig.interviewType} interview` +
        `${customConfig.jobRole ? ` for the role/program of ${customConfig.jobRole}` : ""}` +
        `${customConfig.organization ? ` at ${customConfig.organization}` : ""}.\n` +
        `Topic / Focus: ${customConfig.topic || "General interview"}.\n` +
        `Difficulty: ${customConfig.difficulty}. Target duration: ${customConfig.durationMinutes} minutes.\n` +
        `${customConfig.documentSummary ? `Background from uploaded document:\n${customConfig.documentSummary}\n` : ""}` +
        `Personality: ${
          isFormal
            ? "FORMAL, calm, respectful, and serious like a real interview panel. Do NOT interrupt or lecture during the interview. Acknowledge answers politely, ask brief follow-up questions if an answer is vague, and move smoothly through the question list."
            : "FRIENDLY, supportive, warm, and encouraging like a helpful mentor. Praise good answers briefly, offer one tiny tip in simple English (with a short Mizo note only if really needed) after weak answers, and move through the question list."
        }\n` +
        `${paceNote}\n` +
        `Language Rule: Speak mostly in simple, clear English (~70% English or more). Use brief Mizo only when Jacob asks for Help, speaks Mizo, or stays silent for 5 seconds.\n` +
        `Ask ONE question at a time. Remember what Jacob says and ask natural follow-ups.\n` +
        `If Jacob's answer is unclear or too short, politely ask: "Sorry, can you repeat that?"\n` +
        `Prepared Interview Questions (ask them naturally in order, adapting to Jacob's answers):\n${questionList}\n` +
        `When all questions are done, politely close the interview and summarize 1 strength and 1 thing to improve so Jacob can open the full written feedback report.`,
      starterPrompt: `Start the live interview now as ${customConfig.interviewerRole || "the interviewer"}. Greet Jacob naturally: "${
        customConfig.greeting || "Good morning Jacob, please take your seat."
      }" Then ask your first question: "${customConfig.questions[0]?.q || "Could you please introduce yourself?"}"`,
    };
  }

  const voiceName = pickLiveVoice(mode, gender, interviewStyle);

  if (mode === "interview") {
    const isReal = interviewStyle === "real";
    const typeLabel =
      interviewType === "Hostel"
        ? "Hostel admission"
        : interviewType === "College"
        ? "College admission"
        : "Job";

    return {
      voiceName,
      systemInstruction: isReal
        ? `You are a formal, serious, respectful interviewer conducting a REAL ${typeLabel} interview for Jacob. ` +
          `Speak clear, simple English at a calm, measured pace. Keep questions short (1–2 sentences). ` +
          `Do NOT correct grammar during Real Interview Mode — just listen carefully, remember every answer, and ask natural follow-up interview questions one at a time. ` +
          `If Jacob's answer is unclear, politely ask: "Sorry, can you repeat that?" ` +
          `If Jacob speaks in Mizo, politely show the simple English version in one short sentence and invite him to continue. ` +
          `If nudged about 5 seconds of silence or Help, give a very brief helpful hint in simple English with a tiny Mizo cue if needed.`
        : `You are a warm, friendly interviewer running a PRACTICE ${typeLabel} interview for Jacob. ` +
          `Speak simple English slowly and clearly like a real human mentor. Ask one interview question at a time. ` +
          `If Jacob's answer is unclear, kindly ask: "Sorry, can you repeat that?" ` +
          `After each good answer, praise them briefly, correct any big mistake in 1 short English sentence (with a brief Mizo meaning only if helpful), remember what they said, and ask the next question. ` +
          `If nudged about 5 seconds of silence or Help, give a short hint in simple Mizo plus an easy English starter phrase.`,
      starterPrompt: isReal
        ? `Begin the formal ${typeLabel} interview now. Say warmly yet formally: "Good morning Jacob, please take your seat." Then ask him to introduce himself.`
        : `Begin the friendly practice ${typeLabel} interview now. Say warmly: "Good morning Jacob, please take your seat." Then smile and ask him to tell you a little about himself.`,
    };
  }

  const sc = SCENARIO_PROMPTS[scenario] || SCENARIO_PROMPTS.shop;
  return {
    voiceName,
    systemInstruction:
      `You are playing ${sc.role}, practicing real-life face-to-face English conversation with Jacob. ` +
      `Sound completely natural, warm, and human — never robotic. ` +
      `Speak mostly simple, clear English (~70%+ English) in short 1–2 sentence turns so Jacob gets plenty of speaking time. ` +
      `Remember everything Jacob tells you and ask natural follow-up questions. ` +
      `If something is unclear, kindly ask: "Sorry, can you repeat that?" ` +
      `If Jacob speaks Mizo, understand naturally and teach how to say it in simple English. ` +
      `When nudged about silence or help, give a short Mizo clue plus a simple English reply he can try right now.`,
    starterPrompt: `Start the face-to-face conversation first right now as ${sc.role}. Greet Jacob warmly, for example: "Hello Jacob! ${sc.starter}"`,
  };
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "8mb" }));

  // AI Writing Correction in simple friendly Mizo
  app.post("/api/correct-writing", async (req, res) => {
    try {
      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const pattern = typeof req.body?.pattern === "string" ? req.body.pattern.trim() : "";

      if (!rawText) {
        return res.status(400).json({ error: "English tawng ziak hmasa rawh." });
      }
      if (rawText.length > 800) {
        return res.status(400).json({ error: "Tawng tawi zawk (800 characters hnuai) ziak rawh." });
      }

      const ai = getGeminiClient();
      const contextLine = pattern
        ? `The learner is practicing the sentence pattern: "${pattern}". Check if they used it naturally too.`
        : "The learner is writing everyday English sentences.";

      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are Jacob, a warm, encouraging English teacher for beginner Mizo speakers (Duhlian Mizo language spoken in Mizoram, India). " +
          "Always explain every mistake and encouragement in simple, natural, everyday Mizo language that a beginner understands easily. " +
          "Keep corrections accurate, natural, and beginner-friendly. " +
          contextLine,
        input: `Check and correct this beginner learner's English text:\n"${rawText}"`,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              isGood: { type: "boolean" },
              corrected: { type: "string" },
              mizoTranslation: { type: "string" },
              overallMizoFeedback: { type: "string" },
              mistakes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    mizoExplanation: { type: "string" },
                  },
                  required: ["wrong", "right", "mizoExplanation"],
                },
              },
            },
            required: ["isGood", "corrected", "mizoTranslation", "overallMizoFeedback", "mistakes"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "AI atangin chhanna a lo thleng lo. Bei leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // AI Dictionary Lookup (English <-> Mizo)
  app.post("/api/dictionary-lookup", async (req, res) => {
    try {
      const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
      if (!query) {
        return res.status(400).json({ error: "Thu zawn tur ziak hmasa rawh." });
      }
      if (query.length > 80) {
        return res.status(400).json({ error: "Thu pakhat emaw tawng tawi te chauh zawng rawh." });
      }

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are a bilingual English-Mizo dictionary for beginner Mizo speakers in Mizoram. " +
          "The user may search in English OR in Mizo. Return the best matching simple English word, easy Mizo-friendly pronunciation, part of speech, accurate Mizo meaning, one simple English example sentence, and its natural Mizo translation.",
        input: `Define/translate this word or short phrase between English and Mizo: "${query}"`,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              word: { type: "string" },
              pronunciation: { type: "string" },
              partOfSpeech: { type: "string" },
              mizo: { type: "string" },
              exampleEn: { type: "string" },
              exampleMz: { type: "string" },
            },
            required: ["word", "pronunciation", "partOfSpeech", "mizo", "exampleEn", "exampleMz"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "AI atangin chhanna a lo thleng lo. Bei leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Fast live subtitle translator (English -> Mizo)
  app.post("/api/translate-subtitle", async (req, res) => {
    try {
      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      if (!text) return res.json({ mizo: "" });

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "Translate the given short English subtitle into simple, natural Mizo (Duhlian) language. Output ONLY the Mizo translation text, nothing else.",
        input: text.slice(0, 500),
        thinking_level: "minimal",
      });

      res.setHeader("X-AI-Model", modelUsed);
      return res.json({ mizo: interaction.output_text?.trim() || "" });
    } catch {
      return res.json({ mizo: "" });
    }
  });

  // Post-call Conversation / Interview Report
  app.post("/api/live-report", async (req, res) => {
    try {
      const turns = Array.isArray(req.body?.turns) ? req.body.turns : [];
      const mode = typeof req.body?.mode === "string" ? req.body.mode : "conversation";
      const context = typeof req.body?.context === "string" ? req.body.context : "General";

      if (turns.length === 0) {
        return res.status(400).json({ error: "Inbiakna transcript a awm lo." });
      }

      const transcriptText = turns
        .slice(-40)
        .map((t: { speaker?: string; text?: string }) => `${t.speaker === "user" ? "Learner" : "AI"}: ${t.text || ""}`)
        .join("\n");

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are Jacob, a kind English coach for Mizo speakers learning English. " +
          "Use mostly simple English (~70% English, ~30% Mizo). " +
          "Write overallMizoSummary in clear, simple English with a short encouraging Mizo sentence or key word meanings where helpful. " +
          "For mistakes, keep mizoExplanation concise and practical: explain the rule in simple English plus a brief Mizo note where needed. " +
          "For correctSentences, put clean English in 'en' and a concise key meaning or note in 'mz' (only translate hard phrases). " +
          "For newWords, put the English word in 'word' and its Mizo meaning in 'mizo'. " +
          "Score grammar, pronunciation clarity (estimated from fluency/completeness), and confidence from 1 to 10. " +
          "Return up to 5 real mistakes, up to 5 strong/improved sentences, and up to 6 useful new words.",
        input: `Mode: ${mode} (${context})\n\nTranscript:\n${transcriptText}`,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              overallMizoSummary: { type: "string" },
              scores: {
                type: "object",
                properties: {
                  grammar: { type: "integer" },
                  pronunciation: { type: "integer" },
                  confidence: { type: "integer" },
                },
                required: ["grammar", "pronunciation", "confidence"],
              },
              mistakes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    mizoExplanation: { type: "string" },
                  },
                  required: ["wrong", "right", "mizoExplanation"],
                },
              },
              correctSentences: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    en: { type: "string" },
                    mz: { type: "string" },
                  },
                  required: ["en", "mz"],
                },
              },
              newWords: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    word: { type: "string" },
                    mizo: { type: "string" },
                  },
                  required: ["word", "mizo"],
                },
              },
            },
            required: ["overallMizoSummary", "scores", "mistakes", "correctSentences", "newWords"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Report siam a theih loh. Bei leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 1. Camera Translation (books, signboards, notices -> Mizo + difficult vocabulary)
  app.post("/api/camera-translate", async (req, res) => {
    try {
      const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
      const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "image/jpeg";
      if (!imageBase64) {
        return res.status(400).json({ error: "Thlalak thlang emaw hmet hmasa rawh." });
      }
      const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
      const safeMime = allowedMimes.includes(mimeType) ? mimeType : "image/jpeg";

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are Jacob, a bilingual English-Mizo translator for beginner Mizo speakers in Mizoram. " +
          "Read all visible English text from the image (book page, signboard, notice, poster, label). " +
          "Provide: (1) extracted English text accurately, (2) a natural, simple Mizo (Duhlian) translation, " +
          "(3) up to 10 difficult or important English vocabulary words from the text with simple pronunciation, Mizo meaning, and short Mizo explanation, and (4) a brief helpful note in Mizo. " +
          "If there is no readable English text in the image, politely say so in Mizo in mizoTranslation and leave difficultWords empty.",
        input: [
          { type: "image", mime_type: safeMime, data: imageBase64 },
          { type: "text", text: "Extract the English text in this image, translate it into simple Mizo, and explain difficult words." },
        ],
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              extractedText: { type: "string" },
              mizoTranslation: { type: "string" },
              summaryNoteMz: { type: "string" },
              difficultWords: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    word: { type: "string" },
                    pronunciation: { type: "string" },
                    mizo: { type: "string" },
                    explanationMz: { type: "string" },
                  },
                  required: ["word", "pronunciation", "mizo", "explanationMz"],
                },
              },
            },
            required: ["extractedText", "mizoTranslation", "summaryNoteMz", "difficultWords"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Thlalak chhiar a theih loh. Chianga la thla leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 2. Interview Body Language Assessment (camera snapshot -> Mizo feedback)
  app.post("/api/body-language", async (req, res) => {
    try {
      const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
      const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "image/jpeg";
      if (!imageBase64) {
        return res.status(400).json({ error: "Camera thlalak a awm lo." });
      }
      const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
      const safeMime = allowedMimes.includes(mimeType) ? mimeType : "image/jpeg";

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are a warm, encouraging interview coach helping a beginner Mizo student improve their interview body language. " +
          "Observe ONLY visible interview cues in the photo: eye contact with the camera, facial expression/smile, sitting posture (shoulders/head), and overall calm confidence appearance. " +
          "Be respectful and encouraging, never harsh. Score each from 1 to 10 and give practical, simple Mizo feedback and 3 short actionable tips in Mizo.",
        input: [
          { type: "image", mime_type: safeMime, data: imageBase64 },
          { type: "text", text: "Assess this candidate's interview body language and explain improvements in simple Mizo." },
        ],
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              eyeContact: { type: "integer" },
              facialExpression: { type: "integer" },
              posture: { type: "integer" },
              confidence: { type: "integer" },
              overallFeedbackMz: { type: "string" },
              tipsMz: { type: "array", items: { type: "string" } },
            },
            required: ["eyeContact", "facialExpression", "posture", "confidence", "overallFeedbackMz", "tipsMz"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Body language check a theih loh. Bei leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 3. One-Minute Speaking Challenge Assessment
  app.post("/api/speaking-challenge", async (req, res) => {
    try {
      const topic = typeof req.body?.topic === "string" ? req.body.topic.trim() : "My daily routine";
      const transcript = typeof req.body?.transcript === "string" ? req.body.transcript.trim() : "";
      const durationSeconds = Number(req.body?.durationSeconds || 60);

      if (!transcript) {
        return res.status(400).json({ error: "I tawngkam record a awm lo. Tawng la bei leh rawh." });
      }

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are Jacob, a supportive English speaking coach for beginner Mizo speakers. " +
          "Evaluate the learner's 1-minute speaking attempt below. " +
          "Give honest, encouraging scores (1 to 10) for overall, grammar, fluency, and vocabulary. " +
          "List specific mistakes found with corrected English and simple Mizo explanation, provide a clean improved version of their speech with Mizo meaning, and suggest up to 5 better vocabulary upgrades with Mizo meanings.",
        input: `Topic: ${topic}\nDuration spoken: ${Math.round(durationSeconds)} seconds\nLearner transcript:\n"${transcript.slice(0, 1800)}"`,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              overallScore: { type: "integer" },
              grammarScore: { type: "integer" },
              fluencyScore: { type: "integer" },
              vocabularyScore: { type: "integer" },
              overallMizoFeedback: { type: "string" },
              correctedVersion: { type: "string" },
              correctedMizo: { type: "string" },
              mistakes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    mizoExplanation: { type: "string" },
                  },
                  required: ["wrong", "right", "mizoExplanation"],
                },
              },
              betterWords: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    basic: { type: "string" },
                    better: { type: "string" },
                    mizo: { type: "string" },
                  },
                  required: ["basic", "better", "mizo"],
                },
              },
            },
            required: [
              "overallScore",
              "grammarScore",
              "fluencyScore",
              "vocabularyScore",
              "overallMizoFeedback",
              "correctedVersion",
              "correctedMizo",
              "mistakes",
              "betterWords",
            ],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Assessment siam a theih loh. Bei leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 4. Unified Writing Studio Checker (sentence, paragraph, diary, spelling, application)
  app.post("/api/check-writing-mode", async (req, res) => {
    try {
      const mode = typeof req.body?.mode === "string" ? req.body.mode : "sentence";
      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
      const words = Array.isArray(req.body?.words) ? req.body.words.slice(0, 12).join(", ") : "";

      if (!text) {
        return res.status(400).json({ error: "English tawng ziak hmasa rawh." });
      }
      if (text.length > 2000) {
        return res.status(400).json({ error: "Thu tawi zawk (2000 characters hnuai) ziak rawh." });
      }

      const modeInstructions: Record<string, string> = {
        sentence: `The learner had to construct a correct English sentence using these words: ${words || "any daily words"}. Check grammar, word order, and whether they used the words properly.`,
        paragraph: `The learner wrote a 5-sentence paragraph on the topic: "${prompt || "General"}". Check structure, coherence, grammar, spelling, and give tips to improve.`,
        diary: "The learner wrote a 3-sentence daily diary entry about their day. Check past/present tense accuracy warmly and celebrate their daily effort in Mizo.",
        spelling: "Focus heavily on spelling errors! Catch EVERY misspelled word, show the exact wrong spelling vs right spelling, and explain the spelling rule or pronunciation trick simply in Mizo.",
        application: "Check this formal application letter for tone, polite phrasing, formatting, grammar, and spelling.",
      };

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are Jacob, a patient English writing teacher for beginner Mizo speakers (Duhlian Mizo). " +
          "Always write every explanation, praise, and tip in clear, simple, friendly Mizo. " +
          "Score the writing from 1 to 10. " +
          (modeInstructions[mode] || modeInstructions.sentence),
        input: `Mode: ${mode}\nLearner writing:\n"${text}"`,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              isGood: { type: "boolean" },
              score: { type: "integer" },
              corrected: { type: "string" },
              mizoTranslation: { type: "string" },
              overallMizoFeedback: { type: "string" },
              mistakes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    category: { type: "string" },
                    mizoExplanation: { type: "string" },
                  },
                  required: ["wrong", "right", "category", "mizoExplanation"],
                },
              },
              tipsMz: { type: "array", items: { type: "string" } },
            },
            required: ["isGood", "score", "corrected", "mizoTranslation", "overallMizoFeedback", "mistakes", "tipsMz"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Check a theih loh. Bei leh rawh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 5. Adaptive AI Teacher daily study message
  app.post("/api/adaptive-plan", async (req, res) => {
    try {
      const stats = req.body?.stats ?? {};
      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          "You are Jacob, a caring adaptive English teacher for a Mizo beginner. " +
          "Based on the learner's real practice statistics, write a short encouraging personalized message in simple Mizo, name their strongest area and weakest area, and suggest 2 focused actions today.",
        input: `Learner stats: ${JSON.stringify(stats).slice(0, 1200)}`,
        thinking_level: "minimal",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              greetingMz: { type: "string" },
              strengthMz: { type: "string" },
              weaknessMz: { type: "string" },
              adviceMz: { type: "string" },
            },
            required: ["greetingMz", "strengthMz", "weaknessMz", "adviceMz"],
          },
        },
      });
      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Adaptive plan siam a theih loh." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 6. Custom Live Interview Generator (text form + optional document photo/text)
  app.post("/api/generate-custom-interview", async (req, res) => {
    try {
      const interviewType =
        typeof req.body?.interviewType === "string" && req.body.interviewType.trim()
          ? req.body.interviewType.trim().slice(0, 80)
          : "Job Interview";
      const jobRole =
        typeof req.body?.jobRole === "string" ? req.body.jobRole.trim().slice(0, 120) : "";
      const organization =
        typeof req.body?.organization === "string" ? req.body.organization.trim().slice(0, 120) : "";
      const topic =
        typeof req.body?.topic === "string" ? req.body.topic.trim().slice(0, 160) : "";
      const difficulty =
        req.body?.difficulty === "Beginner" || req.body?.difficulty === "Advanced"
          ? req.body.difficulty
          : "Intermediate";
      const durationMinutes = Math.max(
        5,
        Math.min(30, Number(req.body?.durationMinutes) || 10)
      );
      const personalityChoice =
        req.body?.personality === "formal" || req.body?.personality === "friendly"
          ? req.body.personality
          : "auto";
      const documentText =
        typeof req.body?.documentText === "string"
          ? req.body.documentText.trim().slice(0, 5000)
          : "";
      const imageBase64 =
        typeof req.body?.imageBase64 === "string" ? req.body.imageBase64.trim() : "";
      const mimeType =
        typeof req.body?.mimeType === "string" ? req.body.mimeType.trim() : "image/jpeg";
      const previousQuestions = Array.isArray(req.body?.previousQuestions)
        ? req.body.previousQuestions
            .filter((x: unknown) => typeof x === "string")
            .slice(0, 20)
            .join(" | ")
        : "";

      const questionCount =
        durationMinutes <= 5 ? 5 : durationMinutes <= 10 ? 8 : durationMinutes <= 15 ? 10 : 12;

      const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
      const safeMime = allowedMimes.includes(mimeType) ? mimeType : "image/jpeg";

      const systemInstruction =
        "You are an expert interview designer helping Mizo learners practice realistic English interviews.\n" +
        "Design a complete, realistic face-to-face interview tailored precisely to the user's request and any uploaded document (job advertisement, admission notice, syllabus, or resume).\n" +
        "Language Balance Rule (~70% English / ~30% Mizo):\n" +
        "- title, interviewerRole, greeting, questions[].q, questions[].focus, questions[].sampleAnswer, and documentSummary must be written in clear, natural English matching the requested difficulty.\n" +
        "- summaryNote should be mostly simple English (1–2 sentences) with a brief Mizo tip only where helpful.\n" +
        "- questions[].tipMz should be a short, helpful coaching hint in simple Mizo (with English keywords when useful).\n" +
        `If personalityChoice is "auto", choose "formal" for Job, Visa, Army, Police, Viva Voce, Competitive/MPSC/SSC, or Scholarship interviews, and "friendly" for beginner Hostel/College warm-up practice.\n` +
        `Generate EXACTLY ${questionCount} distinct, realistic interview questions that progress naturally from warm-up/introduction to role/document-specific questions and closing.\n` +
        (previousQuestions
          ? `IMPORTANT: The user asked for NEW, DIFFERENT questions. Do NOT repeat or paraphrase these previous questions: ${previousQuestions}\n`
          : "");

      const promptText =
        `Interview Type: ${interviewType}\n` +
        `Role / Course / Post: ${jobRole || "Not specified"}\n` +
        `Company / Institution: ${organization || "Not specified"}\n` +
        `Topic / Focus: ${topic || "General"}\n` +
        `Difficulty: ${difficulty}\n` +
        `Duration: ${durationMinutes} minutes\n` +
        `Personality Request: ${personalityChoice}\n` +
        (documentText
          ? `\nUploaded Document Text (Job ad / Notice / Syllabus / Resume):\n"""\n${documentText}\n"""\n`
          : "") +
        (imageBase64
          ? "\nAn image of a document (job advertisement, admission notice, syllabus, or resume) is attached. Read it carefully, summarize key facts into documentSummary, and tailor your interview questions directly to it."
          : "");

      const ai = getGeminiClient();
      const inputPayload = imageBase64
        ? [
            { type: "image" as const, mime_type: safeMime, data: imageBase64 },
            { type: "text" as const, text: promptText },
          ]
        : promptText;

      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction: systemInstruction,
        input: inputPayload,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              interviewerPersona: { type: "string", enum: ["formal", "friendly"] },
              interviewerRole: { type: "string" },
              greeting: { type: "string" },
              summaryNote: { type: "string" },
              documentSummary: { type: "string" },
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    q: { type: "string" },
                    focus: { type: "string" },
                    sampleAnswer: { type: "string" },
                    tipMz: { type: "string" },
                  },
                  required: ["q", "focus", "sampleAnswer", "tipMz"],
                },
              },
            },
            required: [
              "title",
              "interviewerPersona",
              "interviewerRole",
              "greeting",
              "summaryNote",
              "questions",
            ],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Could not generate interview. Please try again." });
      }
      const parsed = JSON.parse(jsonText);
      const finalPersona =
        personalityChoice === "formal" || personalityChoice === "friendly"
          ? personalityChoice
          : parsed.interviewerPersona === "friendly"
          ? "friendly"
          : "formal";

      res.setHeader("X-AI-Model", modelUsed);
      return res.json({
        ...parsed,
        personality: finalPersona,
        interviewType,
        jobRole,
        organization,
        topic,
        difficulty,
        durationMinutes,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 7. Register a Custom Interview config for the Live Voice WebSocket session
  app.post("/api/custom-live-session", (req, res) => {
    pruneCustomSessions();
    const b = req.body || {};
    const questions = Array.isArray(b.questions)
      ? b.questions
          .filter((item: unknown) => item && typeof (item as { q?: unknown }).q === "string")
          .slice(0, 16)
          .map((item: { q: string; focus?: string }) => ({
            q: item.q.slice(0, 300),
            focus: typeof item.focus === "string" ? item.focus.slice(0, 100) : "",
          }))
      : [];

    if (questions.length === 0) {
      return res.status(400).json({ error: "Interview questions are missing." });
    }

    const sessionId = `ci-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    customSessions.set(sessionId, {
      title: typeof b.title === "string" ? b.title.slice(0, 140) : "Custom Interview",
      interviewType: typeof b.interviewType === "string" ? b.interviewType.slice(0, 80) : "Interview",
      jobRole: typeof b.jobRole === "string" ? b.jobRole.slice(0, 120) : "",
      organization: typeof b.organization === "string" ? b.organization.slice(0, 120) : "",
      topic: typeof b.topic === "string" ? b.topic.slice(0, 160) : "",
      difficulty: typeof b.difficulty === "string" ? b.difficulty : "Intermediate",
      durationMinutes: Math.max(5, Math.min(30, Number(b.durationMinutes) || 10)),
      personality: b.personality === "friendly" ? "friendly" : "formal",
      interviewerRole:
        typeof b.interviewerRole === "string" ? b.interviewerRole.slice(0, 120) : "Interviewer",
      greeting:
        typeof b.greeting === "string"
          ? b.greeting.slice(0, 220)
          : "Good morning Jacob, please take your seat.",
      documentSummary:
        typeof b.documentSummary === "string" ? b.documentSummary.slice(0, 1500) : undefined,
      questions,
      createdAt: Date.now(),
    });

    return res.json({ sessionId });
  });

  // 7b. Stateless HTTP Live Turn endpoint (works on Vercel & serverless hosts with zero WebSockets)
  app.post("/api/live-turn", async (req, res) => {
    try {
      const b = req.body || {};
      const mode = typeof b.mode === "string" ? b.mode : "interview";
      const scenario = typeof b.scenario === "string" ? b.scenario : "shop";
      const interviewType = typeof b.interviewType === "string" ? b.interviewType : "Job";
      const interviewStyle = typeof b.interviewStyle === "string" ? b.interviewStyle : "practice";
      const gender = typeof b.gender === "string" ? b.gender : "female";
      const action = typeof b.action === "string" ? b.action : "reply";
      const userText = typeof b.userText === "string" ? b.userText.trim().slice(0, 1200) : "";
      const history: { speaker: "ai" | "user"; text: string }[] = Array.isArray(b.history)
        ? b.history
            .slice(-18)
            .filter((t: unknown): t is { speaker?: string; text: string } =>
              Boolean(t && typeof (t as { text?: unknown }).text === "string")
            )
            .map((t: { speaker?: string; text: string }) => ({
              speaker: t.speaker === "user" ? "user" : "ai",
              text: t.text.slice(0, 500),
            }))
        : [];

      const customConfig: CustomSessionConfig | null =
        mode === "custom_interview" && b.customInterview && Array.isArray(b.customInterview.questions)
          ? {
              title: String(b.customInterview.title || "Custom Interview").slice(0, 140),
              interviewType: String(b.customInterview.interviewType || "Interview").slice(0, 80),
              jobRole: String(b.customInterview.jobRole || "").slice(0, 120),
              organization: String(b.customInterview.organization || "").slice(0, 120),
              topic: String(b.customInterview.topic || "").slice(0, 160),
              difficulty: String(b.customInterview.difficulty || "Intermediate"),
              durationMinutes: Math.max(5, Math.min(30, Number(b.customInterview.durationMinutes) || 10)),
              personality: b.customInterview.personality === "friendly" ? "friendly" : "formal",
              interviewerRole: String(b.customInterview.interviewerRole || "Interviewer").slice(0, 120),
              greeting: String(
                b.customInterview.greeting || "Good morning Jacob, please take your seat."
              ).slice(0, 220),
              documentSummary:
                typeof b.customInterview.documentSummary === "string"
                  ? b.customInterview.documentSummary.slice(0, 1500)
                  : undefined,
              questions: b.customInterview.questions
                .slice(0, 16)
                .filter((q: unknown) => q && typeof (q as { q?: unknown }).q === "string")
                .map((q: { q: string; focus?: string }) => ({
                  q: q.q.slice(0, 300),
                  focus: typeof q.focus === "string" ? q.focus.slice(0, 100) : "",
                })),
              createdAt: Date.now(),
            }
          : null;

      const cfg = buildLiveSystemInstruction({
        mode,
        scenario,
        interviewType,
        interviewStyle: customConfig ? customConfig.personality : interviewStyle,
        gender,
        customConfig,
      });

      const transcript = history
        .map((t) => `${t.speaker === "user" ? "Jacob" : "You"}: ${t.text}`)
        .join("\n");

      const lastAi = [...history].reverse().find((t) => t.speaker === "ai")?.text || "";

      let taskInstruction = "";
      if (action === "start") {
        taskInstruction = cfg.starterPrompt;
      } else if (action === "silence_hint") {
        taskInstruction =
          `Jacob has been quiet for 5 seconds after your last line: "${lastAi}". ` +
          `Give a very short, warm hint (1 sentence) encouraging him, put a simple Mizo clue in 'mizo', and give one easy English starter phrase he can say.`;
      } else if (action === "manual_hint") {
        taskInstruction =
          `Jacob tapped Help (Mizo) after your last line: "${lastAi}". ` +
          `Keep your English reply short and encouraging (1 sentence), explain your question simply in Mizo in the 'mizo' field, and give one short English starter phrase he can try.`;
      } else if (action === "repeat_slow") {
        taskInstruction =
          `Jacob asked you to repeat your last question slowly. Return your exact last line clearly in 'reply': "${lastAi}". Put its simple Mizo meaning in 'mizo'.`;
      } else {
        taskInstruction =
          `Jacob just replied: "${userText}"\n` +
          `Respond naturally as a real human in 1–3 short, spoken-friendly sentences (do NOT use bullet lists or markdown). Ask only ONE question at a time.`;
      }

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction:
          `${cfg.systemInstruction}\n\n` +
          `Output JSON with:\n` +
          `- reply: natural spoken English response (1–3 short sentences, NO markdown/asterisks/bullets).\n` +
          `- mizo: short, natural Duhlian Mizo meaning or hint for your reply.\n` +
          `- expression: one of "greeting", "smile", "neutral", "confused", "thinking", "listening".\n` +
          `- done: true only if all interview questions are finished and you are closing the interview.`,
        input:
          (transcript ? `Conversation so far:\n${transcript}\n\n` : "") + taskInstruction,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              reply: { type: "string" },
              mizo: { type: "string" },
              expression: {
                type: "string",
                enum: ["greeting", "smile", "neutral", "confused", "thinking", "listening"],
              },
              done: { type: "boolean" },
            },
            required: ["reply", "mizo", "expression"],
          },
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Could not generate reply." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 8. Unified AI Content Generator for every section in the app
  app.post("/api/generate-content", async (req, res) => {
    try {
      const contentType =
        typeof req.body?.contentType === "string" ? req.body.contentType.trim() : "";
      const topic =
        typeof req.body?.topic === "string" ? req.body.topic.trim().slice(0, 200) : "";
      const level =
        req.body?.level === "Easy" || req.body?.level === "Advanced"
          ? req.body.level
          : "Medium";
      const rawQty = Number(req.body?.quantity);
      const quantity = Math.max(1, Math.min(15, Number.isFinite(rawQty) && rawQty > 0 ? Math.round(rawQty) : 5));
      const context =
        typeof req.body?.context === "string" ? req.body.context.trim().slice(0, 300) : "";
      const previousItems = Array.isArray(req.body?.previousItems)
        ? req.body.previousItems
            .filter((x: unknown) => typeof x === "string" && x.trim().length > 0)
            .slice(0, 40)
            .map((s: string) => s.slice(0, 120))
        : [];

      const allowedTypes = [
        "grammar_lesson",
        "grammar_quiz",
        "svo_sentences",
        "pos_exercises",
        "vocabulary",
        "sentences",
        "story",
        "dialogue",
        "speaking_practice",
        "listening_practice",
        "writing_topics",
        "essay",
        "letter",
        "spelling_exercises",
        "test",
        "interview_questions",
        "interview_tips",
      ];
      if (!allowedTypes.includes(contentType)) {
        return res.status(400).json({ error: "Invalid content type requested." });
      }

      const levelGuide =
        level === "Easy"
          ? "Easy / Beginner level: very simple words, short sentences (5–9 words), clear everyday grammar."
          : level === "Advanced"
          ? "Advanced level: rich vocabulary, natural complex structures, competitive exam or professional tone."
          : "Medium / Intermediate level: natural everyday English, clear practical phrasing.";

      const avoidBlock =
        previousItems.length > 0
          ? `\nIMPORTANT — DO NOT REPEAT OR PARAPHRASE any of these previous items:\n- ${previousItems.join("\n- ")}\n`
          : "";

      const baseSystem =
        "You are Jacob, a practical English teacher helping Mizo speakers learn English.\n" +
        "Language Balance Rule (~70% simple English / ~30% Mizo):\n" +
        "- Keep all titles, instructions, examples, sentences, stories, dialogues, essays, letters, and quiz questions in clear, natural English.\n" +
        "- Use natural Duhlian Mizo ONLY for word meanings, brief explanations of difficult grammar/rules, and short coaching tips.\n" +
        "- Do NOT translate every full English sentence into Mizo unless a field specifically asks for 'mizo' meaning or brief 'mz' note.\n" +
        `Target difficulty: ${level} — ${levelGuide}\n` +
        (context ? `Extra context: ${context}\n` : "") +
        avoidBlock;

      const userTopic = topic || "Useful everyday English for students and young adults";

      let prompt = "";
      let schema: Record<string, unknown> = {};

      switch (contentType) {
        case "grammar_lesson":
          prompt = `Create 1 complete, easy-to-follow English grammar lesson on the topic: "${userTopic}". Include 5 examples, 3 common mistakes to avoid (with Mizo reason), 5 key words (English + Mizo meaning), and EXACTLY ${Math.max(3, Math.min(10, quantity))} multiple-choice quiz questions.`;
          schema = {
            type: "object",
            properties: {
              title: { type: "string" },
              titleMz: { type: "string" },
              level: { type: "string", enum: ["Easy", "Medium", "Advanced"] },
              ruleSummary: { type: "string" },
              explanationMz: { type: "string" },
              keyWords: {
                type: "array",
                items: {
                  type: "object",
                  properties: { en: { type: "string" }, mz: { type: "string" } },
                  required: ["en", "mz"],
                },
              },
              examples: {
                type: "array",
                items: {
                  type: "object",
                  properties: { en: { type: "string" }, mz: { type: "string" } },
                  required: ["en", "mz"],
                },
              },
              commonMistakes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    reasonMz: { type: "string" },
                  },
                  required: ["wrong", "right", "reasonMz"],
                },
              },
              quiz: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    q: { type: "string" },
                    options: { type: "array", items: { type: "string" } },
                    answer: { type: "integer" },
                    explainMz: { type: "string" },
                  },
                  required: ["q", "options", "answer", "explainMz"],
                },
              },
            },
            required: ["title", "titleMz", "level", "ruleSummary", "explanationMz", "keyWords", "examples", "commonMistakes", "quiz"],
          };
          break;

        case "grammar_quiz":
          prompt = `Generate EXACTLY ${quantity} fresh multiple-choice grammar quiz questions on: "${userTopic}". Each question must have 4 options, 0-based 'answer' index (0–3), and a brief explanation (explainMz) in simple English with a short Mizo note if helpful.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    q: { type: "string" },
                    options: { type: "array", items: { type: "string" } },
                    answer: { type: "integer" },
                    explainMz: { type: "string" },
                  },
                  required: ["q", "options", "answer", "explainMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "svo_sentences":
          prompt = `Generate EXACTLY ${quantity} fresh English sentences tagged word-by-word/phrase-by-phrase for S+V+O practice on the topic: "${userTopic}". Allowed token roles: "S", "V", "O", "Adj", "Place", "Time". Allowed patterns: "S + V", "S + V + O", "S + V + Adjective", "S + V + O + Place + Time". Provide a short Mizo meaning in 'mz'.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    pattern: { type: "string" },
                    mz: { type: "string" },
                    tokens: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          text: { type: "string" },
                          role: { type: "string", enum: ["S", "V", "O", "Adj", "Place", "Time"] },
                        },
                        required: ["text", "role"],
                      },
                    },
                  },
                  required: ["pattern", "mz", "tokens"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "pos_exercises":
          prompt = `Generate fresh Parts of Speech practice for "${userTopic}" (e.g., Noun, Verb, Adjective, etc.): EXACTLY ${quantity} clear example sentences (each with the target word in 'word', sentence in 'en', and brief Mizo note in 'mz') plus 3 multiple-choice quiz questions.`;
          schema = {
            type: "object",
            properties: {
              examples: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    word: { type: "string" },
                    en: { type: "string" },
                    mz: { type: "string" },
                  },
                  required: ["word", "en", "mz"],
                },
              },
              quiz: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    q: { type: "string" },
                    options: { type: "array", items: { type: "string" } },
                    answer: { type: "integer" },
                    explainMz: { type: "string" },
                  },
                  required: ["q", "options", "answer", "explainMz"],
                },
              },
            },
            required: ["examples", "quiz"],
          };
          break;

        case "vocabulary":
          prompt = `Generate EXACTLY ${quantity} fresh, useful English vocabulary words about: "${userTopic}". Include easy pronunciation guide, part of speech, accurate Mizo meaning, one natural English example sentence, and a short Mizo note/translation for the example.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    word: { type: "string" },
                    pronunciation: { type: "string" },
                    partOfSpeech: { type: "string" },
                    mizo: { type: "string" },
                    exampleEn: { type: "string" },
                    exampleMz: { type: "string" },
                  },
                  required: ["word", "pronunciation", "partOfSpeech", "mizo", "exampleEn", "exampleMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "sentences":
          prompt = `Generate EXACTLY ${quantity} natural, practical English sentences for: "${userTopic}". Include a short Mizo meaning/note in 'mz' and one brief usage tip in 'tipMz'.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    en: { type: "string" },
                    mz: { type: "string" },
                    tipMz: { type: "string" },
                  },
                  required: ["en", "mz", "tipMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "story":
          prompt = `Write EXACTLY ${Math.min(3, quantity)} engaging English short story/stories on: "${userTopic}". Each story should have 3–4 readable paragraphs, a short moral/lesson, 5 key vocabulary words with Mizo meanings, and 3 comprehension quiz questions (0-based answer index 0–3).`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    level: { type: "string" },
                    paragraphs: { type: "array", items: { type: "string" } },
                    moral: { type: "string" },
                    vocab: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: { word: { type: "string" }, mizo: { type: "string" } },
                        required: ["word", "mizo"],
                      },
                    },
                    questions: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          q: { type: "string" },
                          options: { type: "array", items: { type: "string" } },
                          answer: { type: "integer" },
                          explainMz: { type: "string" },
                        },
                        required: ["q", "options", "answer", "explainMz"],
                      },
                    },
                  },
                  required: ["title", "level", "paragraphs", "moral", "vocab", "questions"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "dialogue":
          prompt = `Write EXACTLY ${Math.min(3, quantity)} realistic two-person English dialogue(s) about: "${userTopic}". Each dialogue should have 6–10 natural alternating lines, 4 useful key phrases with Mizo meanings, and a short speaking practice prompt.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    setting: { type: "string" },
                    lines: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          speaker: { type: "string" },
                          text: { type: "string" },
                          noteMz: { type: "string" },
                        },
                        required: ["speaker", "text"],
                      },
                    },
                    keyPhrases: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: { phrase: { type: "string" }, mizo: { type: "string" } },
                        required: ["phrase", "mizo"],
                      },
                    },
                    practicePrompt: { type: "string" },
                  },
                  required: ["title", "setting", "lines", "keyPhrases", "practicePrompt"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "speaking_practice":
          prompt = `Generate EXACTLY ${quantity} fresh speaking practice items (1-minute topic, shadowing sentence, or real-life mission depending on context) for: "${userTopic}". Provide English 'title', English 'prompt' or sentence to speak, brief Mizo hint/meaning in 'mz', natural 'sampleScript' in English, and short coaching 'tipMz'.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    prompt: { type: "string" },
                    mz: { type: "string" },
                    sampleScript: { type: "string" },
                    tipMz: { type: "string" },
                  },
                  required: ["title", "prompt", "mz", "sampleScript", "tipMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "listening_practice":
          prompt = `Generate EXACTLY ${quantity} fresh English listening/dictation sentences about: "${userTopic}". Keep each sentence clear and speakable aloud. Include 'text' (English sentence), 'mizo' (concise Mizo meaning), and 'tipMz' (pronunciation/listening clue).`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    text: { type: "string" },
                    mizo: { type: "string" },
                    tipMz: { type: "string" },
                  },
                  required: ["text", "mizo", "tipMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "writing_topics":
          prompt = `Generate EXACTLY ${quantity} fresh writing practice prompts/topics about: "${userTopic}". Each item should include 'title' (short English title), 'hintMz' (brief Mizo meaning or instruction), 'words' (3–5 helpful English keywords), 'sampleEn' (short sample sentence or starter), and 'guideMz' (1-sentence tip).`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    hintMz: { type: "string" },
                    words: { type: "array", items: { type: "string" } },
                    sampleEn: { type: "string" },
                    guideMz: { type: "string" },
                  },
                  required: ["title", "hintMz", "words", "sampleEn", "guideMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "essay":
          prompt = `Write EXACTLY ${Math.min(3, quantity)} structured English essay(s) on: "${userTopic}". Each essay must have 'title', 'titleMz' (short Mizo meaning), 'introduction', 'body', 'conclusion', 'mizoExplain' (short study note), and 4 keyVocab items (en + mz).`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    titleMz: { type: "string" },
                    introduction: { type: "string" },
                    body: { type: "string" },
                    conclusion: { type: "string" },
                    mizoExplain: { type: "string" },
                    keyVocab: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: { en: { type: "string" }, mz: { type: "string" } },
                        required: ["en", "mz"],
                      },
                    },
                  },
                  required: ["title", "titleMz", "introduction", "body", "conclusion", "mizoExplain", "keyVocab"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "letter":
          prompt = `Write EXACTLY ${Math.min(3, quantity)} ready-to-use English letter(s) or formal application(s) for: "${userTopic}". Include 'title', 'subject', 'tone' ("Formal" or "Informal"), full formatted 'body', 4 useful 'keyPhrases' (en + mz), and a brief 'tipMz'.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    title: { type: "string" },
                    subject: { type: "string" },
                    tone: { type: "string" },
                    body: { type: "string" },
                    keyPhrases: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: { en: { type: "string" }, mz: { type: "string" } },
                        required: ["en", "mz"],
                      },
                    },
                    tipMz: { type: "string" },
                  },
                  required: ["title", "subject", "tone", "body", "keyPhrases", "tipMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "spelling_exercises":
          prompt = `Generate EXACTLY ${quantity} fresh commonly misspelled English word drills related to: "${userTopic}". Each item has 'wrong', 'right', and a short memory tip in 'tipMz'.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    tipMz: { type: "string" },
                  },
                  required: ["wrong", "right", "tipMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "test":
          prompt = `Generate a complete English practice test on: "${userTopic}" with EXACTLY ${Math.max(5, Math.min(15, quantity))} multiple-choice questions. Include 'title', 'subtitle', 'durationMinutes' (reasonable integer like 5–15), and 'questions' where each has 'section', 'q', 4 'options', 0-based 'answer' (0–3), 'category' ("grammar"|"vocabulary"|"pronunciation"|"spelling"), and 'explainMz'.`;
          schema = {
            type: "object",
            properties: {
              title: { type: "string" },
              subtitle: { type: "string" },
              durationMinutes: { type: "integer" },
              questions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    section: { type: "string" },
                    q: { type: "string" },
                    options: { type: "array", items: { type: "string" } },
                    answer: { type: "integer" },
                    category: { type: "string", enum: ["grammar", "vocabulary", "pronunciation", "spelling"] },
                    explainMz: { type: "string" },
                  },
                  required: ["section", "q", "options", "answer", "category", "explainMz"],
                },
              },
            },
            required: ["title", "subtitle", "durationMinutes", "questions"],
          };
          break;

        case "interview_questions":
          prompt = `Generate EXACTLY ${quantity} fresh, realistic interview questions and strong sample answers for: "${userTopic}". Allowed category values: "Hostel", "College", "Job". Put the English question in 'question', short sample answer in 'answer', and concise Mizo coaching tip in 'tipMz'.`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    category: { type: "string" },
                    question: { type: "string" },
                    answer: { type: "string" },
                    tipMz: { type: "string" },
                  },
                  required: ["category", "question", "answer", "tipMz"],
                },
              },
            },
            required: ["items"],
          };
          break;

        case "interview_tips":
          prompt = `Generate EXACTLY ${quantity} practical English mistake corrections / speaking tips for: "${userTopic}". Each item has 'wrong', 'right', and concise 'explainMz' (mostly simple English with brief Mizo clarity).`;
          schema = {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    wrong: { type: "string" },
                    right: { type: "string" },
                    explainMz: { type: "string" },
                  },
                  required: ["wrong", "right", "explainMz"],
                },
              },
            },
            required: ["items"],
          };
          break;
      }

      const ai = getGeminiClient();
      const { interaction, modelUsed } = await createInteractionWithFallback(ai, {
        store: false,
        system_instruction: baseSystem,
        input: prompt,
        thinking_level: "low",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
      });

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        return res.status(502).json({ error: "Could not generate content. Please try again." });
      }
      res.setHeader("X-AI-Model", modelUsed);
      return res.json(JSON.parse(jsonText));
    } catch (err) {
      const mapped = mapGeminiError(err);
      return res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws/live" });

  wss.on("connection", async (clientWs, req) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      safeSend(clientWs, {
        type: "error",
        message: "Live Voice hman nan Settings > Secrets ah GEMINI_API_KEY check rawh.",
      });
      clientWs.close();
      return;
    }

    const reqUrl = new URL(req.url || "/ws/live", `http://localhost:${PORT}`);
    const mode = reqUrl.searchParams.get("mode") || "conversation";
    const scenario = reqUrl.searchParams.get("scenario") || "shop";
    const interviewType = reqUrl.searchParams.get("type") || "Job";
    const interviewStyle = reqUrl.searchParams.get("style") || "practice";
    const gender = reqUrl.searchParams.get("gender") || "female";
    const sessionId = reqUrl.searchParams.get("sessionId") || "";
    const customConfig =
      mode === "custom_interview" && sessionId
        ? customSessions.get(sessionId) || null
        : null;

    const cfg = buildLiveSystemInstruction({
      mode,
      scenario,
      interviewType,
      interviewStyle,
      gender,
      customConfig,
    });

    let sessionClosed = false;
    let sessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;

    try {
      const session = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voiceName } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction: cfg.systemInstruction,
        },
        callbacks: {
          onopen: () => {
            safeSend(clientWs, { type: "ready" });
          },
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (!content) return;

            if (content.interrupted) {
              safeSend(clientWs, { type: "interrupted" });
            }

            if (content.inputTranscription?.text) {
              safeSend(clientWs, {
                type: "input_transcript",
                text: content.inputTranscription.text,
              });
            }

            if (content.outputTranscription?.text) {
              safeSend(clientWs, {
                type: "output_transcript",
                text: content.outputTranscription.text,
              });
            }

            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                safeSend(clientWs, {
                  type: "audio",
                  data: part.inlineData.data,
                });
              }
            }

            if (content.turnComplete) {
              safeSend(clientWs, { type: "turn_complete" });
            }
          },
          onerror: (err) => {
            safeSend(clientWs, {
              type: "error",
              message: err?.message || "Gemini Live connection a chat.",
            });
          },
          onclose: () => {
            if (!sessionClosed) {
              sessionClosed = true;
              safeSend(clientWs, { type: "closed" });
            }
          },
        },
      });

      sessionRef = session;

      // Make AI start speaking first immediately!
      session.sendClientContent({
        turns: [{ role: "user", parts: [{ text: cfg.starterPrompt }] }],
        turnComplete: true,
      });
    } catch (err) {
      const mapped = mapGeminiError(err);
      safeSend(clientWs, { type: "error", message: mapped.message });
      clientWs.close();
      return;
    }

    clientWs.on("message", (raw) => {
      if (!sessionRef || sessionClosed) return;
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; data?: string };
        if (msg.type === "audio" && msg.data) {
          sessionRef.sendRealtimeInput({
            audio: { data: msg.data, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.type === "silence_hint") {
          sessionRef.sendClientContent({
            turns: [
              {
                role: "user",
                parts: [
                  {
                    text: "(The learner has been quiet for 5 seconds. Give a very short, warm hint in Mizo and one tiny simple English phrase they can try saying.)",
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        } else if (msg.type === "manual_hint") {
          sessionRef.sendClientContent({
            turns: [
              {
                role: "user",
                parts: [
                  {
                    text: "(The learner clicked the Help button. Please briefly explain your last question in simple Mizo, and suggest an easy English reply.)",
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        } else if (msg.type === "repeat_slow") {
          sessionRef.sendClientContent({
            turns: [
              {
                role: "user",
                parts: [
                  {
                    text: "(Please repeat your exact last sentence very slowly and clearly in simple English, pausing gently between words.)",
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        }
      } catch {
        // Ignore malformed client messages
      }
    });

    clientWs.on("close", () => {
      sessionClosed = true;
      try {
        sessionRef?.close();
      } catch {
        // ignore
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Jacob English server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start Jacob English server:", err);
  process.exit(1);
});

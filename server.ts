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

function mapGeminiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (msg.includes("GEMINI_API_KEY is not configured") || msg.includes("API_KEY_INVALID")) {
    return {
      status: 503,
      message: "AI hnathawhna API key a la inbuatsaih lo. Settings > Secrets ah API key check rawh.",
    };
  }
  if (msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429")) {
    return {
      status: 429,
      message: "Tunah AI hmang tam lutuk a, reilote nghak la bei leh rawh.",
    };
  }
  return {
    status: 500,
    message: "Internet emaw AI server lamah harsatna a awm. Bei leh rawh.",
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

function pickLiveVoice(mode: string, gender: string, interviewStyle: string): string {
  const isFemale = gender === "female";
  if (mode === "interview" && interviewStyle === "real") {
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
}): { systemInstruction: string; voiceName: string; starterPrompt: string } {
  const { mode, scenario, interviewType, interviewStyle, gender } = params;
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
        ? `You are a formal, serious, respectful interviewer conducting a REAL ${typeLabel} interview for Jacob, a beginner Mizo speaker. ` +
          `Speak clear, simple English at a calm, measured pace. Keep questions short (1–2 sentences). ` +
          `Do NOT correct grammar during Real Interview Mode — just listen carefully, remember every answer, and ask natural follow-up interview questions one at a time. ` +
          `If Jacob's answer is unclear or too short to understand, politely ask: "Sorry, can you repeat that?" ` +
          `If Jacob speaks in Mizo, politely note in one short sentence how to say it in simple English and invite him to continue. ` +
          `If nudged about 5 seconds of silence, give one very brief encouraging hint in simple Mizo.`
        : `You are a warm, friendly interviewer running a PRACTICE ${typeLabel} interview for Jacob, a beginner Mizo speaker. ` +
          `Speak simple English slowly and clearly like a real human mentor. Ask one interview question at a time. ` +
          `If Jacob's answer is unclear, kindly ask: "Sorry, can you repeat that?" ` +
          `After each good answer, briefly smile/praise them, gently correct any big mistake in 1 short sentence (with a quick Mizo tip if helpful), remember what they said, and ask the next natural follow-up question. ` +
          `If Jacob speaks Mizo, warmly understand and teach how to say that exact idea in simple English. ` +
          `If nudged about 5 seconds of silence, give a short friendly hint in Mizo with a starter English phrase they can repeat.`,
      starterPrompt: isReal
        ? `Begin the formal ${typeLabel} interview now. Say warmly yet formally: "Good morning Jacob, please take your seat." Then ask him to introduce himself.`
        : `Begin the friendly practice ${typeLabel} interview now. Say warmly: "Good morning Jacob, please take your seat." Then smile and ask him to tell you a little about himself.`,
    };
  }

  const sc = SCENARIO_PROMPTS[scenario] || SCENARIO_PROMPTS.shop;
  return {
    voiceName,
    systemInstruction:
      `You are playing ${sc.role}, practicing real-life face-to-face English conversation with Jacob, a beginner Mizo speaker from Mizoram. ` +
      `Sound completely natural, warm, and human — never robotic. ` +
      `Always speak simple English, slow and clear, in short 1–2 sentence turns so Jacob has plenty of time to speak. ` +
      `Remember everything Jacob tells you in this conversation and ask natural follow-up questions. ` +
      `If something is unclear, kindly ask: "Sorry, can you repeat that?" ` +
      `If Jacob speaks Mizo, understand him naturally, praise him for trying, and gently teach him how to say that sentence in simple English. ` +
      `When nudged about silence or help, give a very short helpful hint in Mizo plus a simple English sentence he can say right now.`,
    starterPrompt: `Start the face-to-face conversation first right now as ${sc.role}. Greet Jacob warmly with eye contact, for example: "Good morning Jacob, please take your seat. ${sc.starter}"`,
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

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Jacob, a warm, encouraging English teacher for beginner Mizo speakers (Duhlian Mizo language spoken in Mizoram, India). " +
          "Always explain every mistake and encouragement in simple, natural, everyday Mizo language that a beginner understands easily. " +
          "Keep corrections accurate, natural, and beginner-friendly. " +
          contextLine,
        input: `Check and correct this beginner learner's English text:\n"${rawText}"`,
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are a bilingual English-Mizo dictionary for beginner Mizo speakers in Mizoram. " +
          "The user may search in English OR in Mizo. Return the best matching simple English word, easy Mizo-friendly pronunciation, part of speech, accurate Mizo meaning, one simple English example sentence, and its natural Mizo translation.",
        input: `Define/translate this word or short phrase between English and Mizo: "${query}"`,
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "Translate the given short English subtitle into simple, natural Mizo (Duhlian) language. Output ONLY the Mizo translation text, nothing else.",
        input: text.slice(0, 500),
        generation_config: { thinking_level: "minimal" },
      });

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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Jacob, a kind English coach for beginner Mizo speakers. " +
          "Analyze the voice conversation/interview transcript below and return a helpful, encouraging report in simple Mizo. " +
          "Score grammar, pronunciation clarity (estimate from transcript fluency/completeness), and confidence from 1 to 10. " +
          "Highlight up to 5 real mistakes from the Learner with Mizo explanation, up to 5 strong/better English sentences with Mizo translation, and up to 6 useful new words with Mizo meanings.",
        input: `Mode: ${mode} (${context})\n\nTranscript:\n${transcriptText}`,
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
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
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are a warm, encouraging interview coach helping a beginner Mizo student improve their interview body language. " +
          "Observe ONLY visible interview cues in the photo: eye contact with the camera, facial expression/smile, sitting posture (shoulders/head), and overall calm confidence appearance. " +
          "Be respectful and encouraging, never harsh. Score each from 1 to 10 and give practical, simple Mizo feedback and 3 short actionable tips in Mizo.",
        input: [
          { type: "image", mime_type: safeMime, data: imageBase64 },
          { type: "text", text: "Assess this candidate's interview body language and explain improvements in simple Mizo." },
        ],
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Jacob, a supportive English speaking coach for beginner Mizo speakers. " +
          "Evaluate the learner's 1-minute speaking attempt below. " +
          "Give honest, encouraging scores (1 to 10) for overall, grammar, fluency, and vocabulary. " +
          "List specific mistakes found with corrected English and simple Mizo explanation, provide a clean improved version of their speech with Mizo meaning, and suggest up to 5 better vocabulary upgrades with Mizo meanings.",
        input: `Topic: ${topic}\nDuration spoken: ${Math.round(durationSeconds)} seconds\nLearner transcript:\n"${transcript.slice(0, 1800)}"`,
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Jacob, a patient English writing teacher for beginner Mizo speakers (Duhlian Mizo). " +
          "Always write every explanation, praise, and tip in clear, simple, friendly Mizo. " +
          "Score the writing from 1 to 10. " +
          (modeInstructions[mode] || modeInstructions.sentence),
        input: `Mode: ${mode}\nLearner writing:\n"${text}"`,
        generation_config: { thinking_level: "low" },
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
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        store: false,
        system_instruction:
          "You are Jacob, a caring adaptive English teacher for a Mizo beginner. " +
          "Based on the learner's real practice statistics, write a short encouraging personalized message in simple Mizo, name their strongest area and weakest area, and suggest 2 focused actions today.",
        input: `Learner stats: ${JSON.stringify(stats).slice(0, 1200)}`,
        generation_config: { thinking_level: "minimal" },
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

    const cfg = buildLiveSystemInstruction({
      mode,
      scenario,
      interviewType,
      interviewStyle,
      gender,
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

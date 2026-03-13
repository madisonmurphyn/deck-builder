import { GoogleGenerativeAI } from "@google/generative-ai";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PRIMARY_MODEL = "gemini-2.5-flash";
const FALLBACK_MODEL = "gemini-flash-latest";

async function callWithModel(
  genAI: GoogleGenerativeAI,
  modelName: string,
  prompt: string,
  options?: { responseMimeType?: string; maxOutputTokens?: number }
): Promise<string> {
  const generationConfig: { responseMimeType?: string; maxOutputTokens?: number } = {};
  if (options?.responseMimeType) generationConfig.responseMimeType = options.responseMimeType;
  if (options?.maxOutputTokens != null) generationConfig.maxOutputTokens = options.maxOutputTokens;
  const model = genAI.getGenerativeModel({
    model: modelName,
    ...(Object.keys(generationConfig).length > 0 && { generationConfig }),
  });
  const maxRetries = 3;
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (err) {
      lastError = err;
      if (attempt === maxRetries) break;
      const message = err instanceof Error ? err.message : String(err);
      if (!message.includes("429")) throw err;
      await sleep(2 ** (attempt + 1) * 1000);
    }
  }
  throw lastError;
}

export interface CallGeminiOptions {
  /** Request valid JSON output (responseMimeType: application/json). */
  json?: boolean;
  /** Max tokens in the response (avoids truncation for long outputs). */
  maxOutputTokens?: number;
}

/**
 * Gemini client for LLM calls (outline, slide writer, design).
 * Uses process.env.GEMINI_API_KEY. Tries gemini-2.5-flash, then falls back to gemini-flash-latest.
 * Retries on 429 with exponential backoff (max 3 retries).
 * Pass options.json: true to get valid JSON output.
 */
export async function callGemini(
  prompt: string,
  options?: CallGeminiOptions
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }
  const genAI = new GoogleGenerativeAI(apiKey);
  const genConfig: { responseMimeType?: string; maxOutputTokens?: number } = options?.json
    ? { responseMimeType: "application/json" }
    : {};
  if (options?.maxOutputTokens != null) genConfig.maxOutputTokens = options.maxOutputTokens;
  try {
    return await callWithModel(genAI, PRIMARY_MODEL, prompt, Object.keys(genConfig).length ? genConfig : undefined);
  } catch {
    return await callWithModel(genAI, FALLBACK_MODEL, prompt, Object.keys(genConfig).length ? genConfig : undefined);
  }
}

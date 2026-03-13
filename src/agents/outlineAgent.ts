import type { DeckBuilderState, AgentStep, SlideOutline, Slide, SlideType } from "@/types";

const VALID_SLIDE_TYPES: SlideType[] = ["title", "content", "two-column", "quote", "chart", "closing"];
function toSlideType(s: unknown): SlideType {
  return typeof s === "string" && VALID_SLIDE_TYPES.includes(s as SlideType) ? (s as SlideType) : "content";
}

/** Remove trailing commas before ] or } only when not inside a double-quoted string. */
function removeTrailingCommas(json: string): string {
  let out = "";
  let i = 0;
  let inString = false;
  let escape = false;
  while (i < json.length) {
    const c = json[i];
    if (escape) {
      out += c;
      escape = false;
      i++;
      continue;
    }
    if (inString) {
      if (c === "\\") {
        out += c;
        escape = true;
        i++;
        continue;
      }
      if (c === '"') {
        inString = false;
        out += c;
        i++;
        continue;
      }
      out += c;
      i++;
      continue;
    }
    if (c === '"') {
      inString = true;
      out += c;
      i++;
      continue;
    }
    if (c === ",") {
      let j = i + 1;
      while (j < json.length && /[\s]/.test(json[j])) j++;
      while (j < json.length) {
        if (json[j] === "]" || json[j] === "}") {
          i++;
          continue;
        }
        if (json[j] === '"') {
          j++;
          while (j < json.length && (json[j] !== '"' || json[j - 1] === "\\")) j++;
          j++;
          continue;
        }
        break;
      }
    }
    out += c;
    i++;
  }
  return out;
}

import { callGemini } from "@/lib/gemini";
import { jsonrepair } from "jsonrepair";

/**
 * Synthesize corpus/enrichedCorpus into a structured slide outline via Gemini.
 * Outputs: { outline, currentStep: "awaiting_approval" }; then graph interrupts for human approval.
 */
export async function outlineAgent(
  state: DeckBuilderState
): Promise<Partial<DeckBuilderState>> {
  const text = (state.enrichedCorpus || state.corpus || "").trim();
  if (!text) {
    return {
      outline: { title: state.title || "Untitled", slides: [] },
      currentStep: "awaiting_approval" as AgentStep,
    };
  }

  const requestedCount = typeof state.requestedSlideCount === "number" && state.requestedSlideCount >= 3 && state.requestedSlideCount <= 15
    ? state.requestedSlideCount
    : 8;
  console.log("[outlineAgent] requestedSlideCount:", state.requestedSlideCount, "-> using", requestedCount);

  const prompt = `
TASK: Generate exactly ${requestedCount} slides. Your response must be a JSON object with a "slides" array containing exactly ${requestedCount} slide objects. Not fewer.

You are a presentation expert. Create a fully thought-out, professional slide outline. The user will review it and then build slides. Every slide must be complete and ready to use—no placeholder text like "Headline" or generic content.

CRITICAL: Output exactly ${requestedCount} slides. First slide: type "title". Last slide: type "closing". All other slides: type "content", "two-column", or "quote" as fits the narrative. Every slide must have a specific, meaningful headline (never the word "Headline") and, for content slides, 3-5 concrete bullets.

RULES:
- Headlines: one clear, impactful line per slide, 5–8 words and preferably under 60 characters. No subtitles or run-on sentences in the headline.
- Bullets: 3-5 concise points per content slide; no filler. Do NOT simply repeat the headline in the bullets—each bullet should add new detail.
- Speaker notes: 1-2 sentences per slide for the presenter.
- Image suggestion (imageQuery): For every slide except the title, provide a short image search phrase (2-8 words), e.g. "diverse team in modern office", "analytics dashboard screen". Leave "" for the title slide.
- Keep all strings short. Escape internal quotes with backslash. No trailing commas in JSON.

Content:
${text}

Return ONLY a valid JSON object. No markdown, no backticks, no explanation.
{
  "title": "Presentation title",
  "slides": [
    { "slideNumber": 1, "type": "title", "headline": "Specific title here", "bullets": [], "speakerNotes": "...", "imageQuery": "" },
    { "slideNumber": 2, "type": "content", "headline": "Specific headline for this slide", "bullets": ["Point one", "Point two"], "speakerNotes": "...", "imageQuery": "image search phrase" }
  ]
}
You must output exactly ${requestedCount} slides in the slides array.
`;

  const parseSlidesFromRaw = (raw: string): { title?: string; slides?: unknown[] } => {
    let cleaned = raw
      .replace(/^[\s\S]*?```(?:json)?\s*/, "")
      .replace(/\s*```[\s\S]*$/, "")
      .replace(/^[\s\S]*?\{/, "{");
    // Trim trailing text after the root object: keep only up to the last } (root object closer)
    const lastBrace = cleaned.lastIndexOf("}");
    if (lastBrace !== -1) cleaned = cleaned.slice(0, lastBrace + 1);
    cleaned = removeTrailingCommas(cleaned);
    let parsed: { title?: string; slides?: unknown[] };
    try {
      parsed = JSON.parse(cleaned) as { title?: string; slides?: unknown[] };
    } catch {
      try {
        parsed = JSON.parse(jsonrepair(cleaned)) as { title?: string; slides?: unknown[] };
      } catch {
        cleaned = cleaned.replace(/\n/g, " ").replace(/\r/g, " ");
        cleaned = removeTrailingCommas(cleaned);
        try {
          parsed = JSON.parse(cleaned) as { title?: string; slides?: unknown[] };
        } catch {
          parsed = JSON.parse(jsonrepair(cleaned)) as { title?: string; slides?: unknown[] };
        }
      }
    }
    return parsed;
  };

  /** Generous limit so 10–12 slides of JSON are not truncated (each slide ~200–400 chars). */
  const OUTLINE_MAX_TOKENS = 8192;

  try {
    let raw = await callGemini(prompt, { json: true, maxOutputTokens: OUTLINE_MAX_TOKENS });
    console.log("[outlineAgent] Raw response length:", raw?.length ?? 0, "chars", raw?.length && raw.length < 1500 ? "(suspiciously short – possible truncation)" : "");
    let parsed = parseSlidesFromRaw(raw);
    let slideList = parsed.slides ?? [];
    for (let attempt = 0; slideList.length < requestedCount && attempt < 2; attempt++) {
      console.warn("[outlineAgent] Got", slideList.length, "slides, requested", requestedCount, attempt === 0 ? "- retrying" : "- second retry");
      const retryPrompt = `You must return exactly ${requestedCount} slides. You returned ${slideList.length}. Output ONLY a valid JSON object: { "title": "...", "slides": [ ... exactly ${requestedCount} objects ... ] }. Each slide: slideNumber (1 to ${requestedCount}), type ("title"|"content"|"closing"|etc), headline, bullets (array), speakerNotes, imageQuery. First slide type "title", last slide type "closing". No markdown, no backticks, no explanation.\n\nContent:\n${text.slice(0, 2000)}`;
      const retryRaw = await callGemini(retryPrompt, { json: true, maxOutputTokens: OUTLINE_MAX_TOKENS });
      parsed = parseSlidesFromRaw(retryRaw);
      slideList = parsed.slides ?? [];
    }
    console.log("[outlineAgent] Parsed", slideList.length, "slides (requested", requestedCount + ")");

    const slides: Slide[] = (slideList).map((s: unknown, i: number) => {
      const x = s as Record<string, unknown>;
      return {
        slideNumber: typeof x.slideNumber === "number" ? x.slideNumber : i + 1,
        type: toSlideType(x.type),
        headline: typeof x.headline === "string" ? x.headline : "",
        subtitle: typeof x.subtitle === "string" ? x.subtitle : undefined,
        bullets: Array.isArray(x.bullets) ? x.bullets.filter((b): b is string => typeof b === "string") : [],
        speakerNotes: typeof x.speakerNotes === "string" ? x.speakerNotes : "",
        imageQuery: typeof x.imageQuery === "string" ? x.imageQuery.trim() : undefined,
      };
    });
    const parsedOutline: SlideOutline = {
      title: typeof parsed.title === "string" ? parsed.title : state.title || "Untitled",
      slides,
    };
    return {
      outline: parsedOutline,
      currentStep: "awaiting_approval" as AgentStep,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      error: message,
      currentStep: "outline" as AgentStep,
    };
  }
}

import type { DeckBuilderState } from "@/types";
import { scrapeUrl } from "@/lib/firecrawl";
import { PDFParse } from "pdf-parse";

/** Normalize whitespace: collapse runs to single space, trim */
function cleanWhitespace(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** First sentence or up to 8 words */
function titleFromPrompt(input: string): string {
  const cleaned = cleanWhitespace(input);
  const firstSentence = cleaned.split(/[.!?]/)[0]?.trim() ?? cleaned;
  const words = firstSentence.split(/\s+/).filter(Boolean);
  return words.length > 8 ? words.slice(0, 8).join(" ") : firstSentence;
}

/** Try to get page title from markdown: first # heading or first line */
function titleFromMarkdown(markdown: string): string {
  const trimmed = markdown.trim();
  const headingMatch = trimmed.match(/^#\s+(.+)$/m);
  if (headingMatch) return headingMatch[1].trim();
  const firstLine = trimmed.split("\n")[0]?.trim();
  if (firstLine) return firstLine.replace(/^#+\s*/, "").trim();
  return trimmed.slice(0, 60).trim() || "Untitled";
}

/** First heading (line starting with #) or first non-empty line from PDF text */
function titleFromPdfText(text: string): string {
  const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const heading = line.replace(/^#+\s*/, "").trim();
    if (heading.length > 0) return heading.slice(0, 80);
  }
  const first = lines[0];
  if (first) return first.slice(0, 80);
  return text.slice(0, 60).trim() || "Untitled";
}

/**
 * Normalize all input types (topic, PDF, URL) into a single clean text corpus.
 * Returns: { corpus, inputType, title, currentStep }.
 */
export async function intakeAgent(
  state: DeckBuilderState
): Promise<Partial<DeckBuilderState>> {
  const { rawInput, inputType } = state;
  let corpus: string;
  let title: string;

  try {
    if (inputType === "prompt") {
      corpus = cleanWhitespace(rawInput);
      title = titleFromPrompt(rawInput);
    } else if (inputType === "url") {
      const markdown = await scrapeUrl(rawInput);
      corpus = cleanWhitespace(markdown);
      title = titleFromMarkdown(markdown);
    } else if (inputType === "pdf") {
      const buffer = Buffer.from(rawInput, "base64");
      const parser = new PDFParse({ data: buffer });
      const textResult = await parser.getText();
      await parser.destroy();
      corpus = cleanWhitespace(textResult.text);
      title = titleFromPdfText(textResult.text);
    } else {
      corpus = cleanWhitespace(rawInput);
      title = titleFromPrompt(rawInput);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      error: `Intake failed: ${message}`,
      currentStep: "intake",
    };
  }

  return {
    corpus,
    inputType,
    title,
    currentStep: "intake",
    requestedSlideCount: state.requestedSlideCount,
  };
}

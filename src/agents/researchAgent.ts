import type { DeckBuilderState } from "@/types";
import { searchTavily } from "@/lib/tavily";

/**
 * Enrich the corpus with supporting facts, stats, and context via Tavily.
 * Only runs when inputType === "prompt" (skipped for PDF/URL).
 * Outputs: { enrichedCorpus, sources, currentStep: "research" }.
 */
export async function researchAgent(
  state: DeckBuilderState
): Promise<Partial<DeckBuilderState>> {
  const corpus = (state.corpus || "").trim();
  if (!corpus) {
    return {
      enrichedCorpus: "",
      sources: [],
      currentStep: "research",
      requestedSlideCount: state.requestedSlideCount,
    };
  }

  try {
    const sources = await searchTavily(corpus);
    const enrichedCorpus = corpus + "\n\n" + sources.join("\n\n");
    return {
      enrichedCorpus,
      sources,
      currentStep: "research",
      requestedSlideCount: state.requestedSlideCount,
    };
  } catch {
    return {
      enrichedCorpus: corpus,
      sources: [],
      currentStep: "research",
      requestedSlideCount: state.requestedSlideCount,
    };
  }
}

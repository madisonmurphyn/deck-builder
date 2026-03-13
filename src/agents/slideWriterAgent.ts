import type { DeckBuilderState } from "@/types";

/**
 * Expand the approved outline into full slide content (headlines, body, speaker notes).
 * Outputs: { slides: Slide[] }.
 */
export async function slideWriterAgent(
  state: DeckBuilderState
): Promise<Partial<DeckBuilderState>> {
  // TODO: use approvedOutline; call Gemini to expand each slide into polished Slide objects;
  // set slides, currentStep: "slide_writer"
  return {
    currentStep: "slide_writer",
  };
}

import type { DeckBuilderState } from "@/types";

/**
 * Assign layout, theme, and imageQuery per slide for the publisher.
 * Outputs: { designedSlides: DesignedSlide[] }.
 */
export async function designAgent(
  state: DeckBuilderState
): Promise<Partial<DeckBuilderState>> {
  // TODO: map slides to DesignedSlide with layout, theme, imageQuery;
  // set designedSlides, currentStep: "design"
  return {
    currentStep: "design",
  };
}

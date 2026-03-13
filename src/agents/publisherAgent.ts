import { createPresentation } from "@/lib/googleSlides";
import type { DeckBuilderState, DesignedSlide, Slide } from "@/types";

/**
 * Build a list of slides to publish: use designedSlides if present, otherwise
 * derive from slides or approvedOutline so the flow works before design/slideWriter are implemented.
 */
function getSlidesToPublish(state: DeckBuilderState): DesignedSlide[] {
  if (state.designedSlides?.length) return state.designedSlides;
  const slides: Slide[] = state.slides?.length
    ? state.slides
    : state.approvedOutline?.slides ?? [];
  return slides.map((s) => ({
    ...s,
    layout: "TITLE_AND_BODY",
    theme: "",
    imageQuery: s.imageQuery ?? "",
  }));
}

/**
 * Call Google Slides API to create the deck and fill slides.
 * Outputs: { presentationId, presentationUrl, currentStep: "complete" }.
 */
export async function publisherAgent(
  state: DeckBuilderState
): Promise<Partial<DeckBuilderState>> {
  const accessToken = state.accessToken;
  if (!accessToken) {
    return {
      error: "Google sign-in required to publish",
      currentStep: "publish",
    };
  }

  const slidesToPublish = getSlidesToPublish(state);
  const title =
    state.title ||
    state.approvedOutline?.title ||
    state.outline?.title ||
    "Untitled Presentation";

  try {
    const { id: presentationId, url: presentationUrl } = await createPresentation(
      slidesToPublish,
      title,
      accessToken
    );
    return {
      presentationId,
      presentationUrl,
      currentStep: "complete",
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      error: `Publish failed: ${message}`,
      currentStep: "publish",
    };
  }
}

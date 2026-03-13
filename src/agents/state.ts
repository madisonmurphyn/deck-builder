import { Annotation } from "@langchain/langgraph";
import type {
  SlideOutline,
  Slide,
  DesignedSlide,
  AgentStep,
} from "@/types";

/**
 * LangGraph state annotation mirroring DeckBuilderState.
 * Each field uses last-value semantics (node returns partial update).
 */
export const DeckBuilderStateAnnotation = Annotation.Root({
  rawInput: Annotation<string>(),
  inputType: Annotation<"prompt" | "pdf" | "url">(),
  requestedSlideCount: Annotation<number>(),
  title: Annotation<string>(),
  corpus: Annotation<string>(),
  enrichedCorpus: Annotation<string>(),
  sources: Annotation<string[]>(),
  outline: Annotation<SlideOutline>(),
  approvedOutline: Annotation<SlideOutline>(),
  slides: Annotation<Slide[]>(),
  designedSlides: Annotation<DesignedSlide[]>(),
  presentationId: Annotation<string>(),
  presentationUrl: Annotation<string>(),
  humanApproved: Annotation<boolean>(),
  error: Annotation<string | null>(),
  currentStep: Annotation<AgentStep>(),
  accessToken: Annotation<string>(),
});

export type GraphState = typeof DeckBuilderStateAnnotation.State;
export type GraphUpdate = typeof DeckBuilderStateAnnotation.Update;

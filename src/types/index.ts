/** Slide layout type for outline and design */
export type SlideType =
  | "title"
  | "content"
  | "two-column"
  | "quote"
  | "chart"
  | "closing";

/** Base slide structure from outline and slide writer */
export interface Slide {
  slideNumber: number;
  type: SlideType;
  headline: string;
  /** Optional short subtitle, primarily used on the title slide */
  subtitle?: string;
  bullets: string[];
  speakerNotes: string;
  /** Optional: suggested image search description to elevate the slide (e.g. for placeholders or future image insertion) */
  imageQuery?: string;
}

/** Slide with design metadata for publisher */
export interface DesignedSlide extends Slide {
  layout: string;
  theme: string;
  imageQuery: string;
}

/** Full outline: deck title + ordered slides */
export interface SlideOutline {
  title: string;
  slides: Slide[];
}

/** Pipeline step for progress UI and control flow */
export type AgentStep =
  | "intake"
  | "research"
  | "outline"
  | "awaiting_approval"
  | "slide_writer"
  | "design"
  | "publish"
  | "complete";

/** Full state: all agent inputs/outputs and control fields */
export interface DeckBuilderState {
  // Input
  rawInput: string;
  inputType: "prompt" | "pdf" | "url";
  /** Requested number of slides for the outline (user choice at intake). */
  requestedSlideCount?: number;

  // Agent outputs
  title: string;
  corpus: string;
  enrichedCorpus: string;
  sources: string[];
  outline: SlideOutline;
  approvedOutline: SlideOutline;
  slides: Slide[];
  designedSlides: DesignedSlide[];

  // Output
  presentationId: string;
  presentationUrl: string;

  // Control
  humanApproved: boolean;
  error: string | null;
  currentStep: AgentStep;

  // Google OAuth (from session cookie, passed into graph for publisher)
  accessToken: string; // set when starting/resuming the graph from API routes that read the cookie
}

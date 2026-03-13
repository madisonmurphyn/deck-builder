import { StateGraph, START, END, MemorySaver } from "@langchain/langgraph";
import type { DeckBuilderState } from "@/types";
import { DeckBuilderStateAnnotation } from "./state";
import { intakeAgent } from "./intakeAgent";
import { researchAgent } from "./researchAgent";
import { outlineAgent } from "./outlineAgent";
import { slideWriterAgent } from "./slideWriterAgent";
import { designAgent } from "./designAgent";
import { publisherAgent } from "./publisherAgent";

/** Route after intake: skip research when input is PDF or URL */
function routeAfterIntake(
  state: DeckBuilderState
): "researchAgent" | "outlineAgent" {
  if (state.inputType === "pdf" || state.inputType === "url") {
    return "outlineAgent";
  }
  return "researchAgent";
}

const builder = new StateGraph(DeckBuilderStateAnnotation)
  .addNode("intakeAgent", intakeAgent)
  .addNode("researchAgent", researchAgent)
  .addNode("outlineAgent", outlineAgent)
  .addNode("slideWriterAgent", slideWriterAgent)
  .addNode("designAgent", designAgent)
  .addNode("publisherAgent", publisherAgent)
  .addEdge(START, "intakeAgent")
  .addConditionalEdges("intakeAgent", routeAfterIntake, [
    "researchAgent",
    "outlineAgent",
  ])
  .addEdge("researchAgent", "outlineAgent")
  .addEdge("outlineAgent", "slideWriterAgent")
  .addEdge("slideWriterAgent", "designAgent")
  .addEdge("designAgent", "publisherAgent")
  .addEdge("publisherAgent", END);

const checkpointer = new MemorySaver();

/** Human approval checkpoint: interrupt after outlineAgent; resume with approvedOutline in state */
export const deckBuilderGraph = builder.compile({
  checkpointer,
  interruptAfter: ["outlineAgent"],
});

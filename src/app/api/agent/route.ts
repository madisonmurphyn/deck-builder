import { NextResponse } from "next/server";
import { deckBuilderGraph } from "@/agents/graph";
import { getValidAccessToken } from "@/lib/auth";
import type { DeckBuilderState } from "@/types";
import { randomUUID } from "crypto";

const DEFAULT_SLIDE_COUNT = 8;

function getInitialState(
  input: string,
  inputType: "prompt" | "pdf" | "url",
  accessToken: string,
  requestedSlideCount?: number
): Partial<DeckBuilderState> {
  const slideCount = typeof requestedSlideCount === "number" && requestedSlideCount >= 3 && requestedSlideCount <= 15
    ? requestedSlideCount
    : DEFAULT_SLIDE_COUNT;
  return {
    rawInput: input,
    inputType,
    requestedSlideCount: slideCount,
    title: "",
    corpus: "",
    enrichedCorpus: "",
    sources: [],
    outline: { title: "", slides: [] },
    approvedOutline: { title: "", slides: [] },
    slides: [],
    designedSlides: [],
    presentationId: "",
    presentationUrl: "",
    humanApproved: false,
    error: null,
    currentStep: "intake",
    accessToken,
  };
}

/**
 * POST { input: string, inputType: "prompt" | "pdf" | "url" }
 * Runs the graph with streamMode: "updates" and streams NDJSON.
 * First chunk: { event: "thread_id", threadId }. Then one chunk per node update.
 */
export async function POST(request: Request) {
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      const returnUrl = "/building";
      return NextResponse.json(
        {
          error: "Your session has expired. Please sign in again.",
          redirect: `/api/auth?returnUrl=${encodeURIComponent(returnUrl)}`,
        },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { input, inputType, requestedSlideCount } = body as {
      input?: string;
      inputType?: "prompt" | "pdf" | "url";
      requestedSlideCount?: number;
    };
    const validType = inputType && ["prompt", "pdf", "url"].includes(inputType) ? inputType : null;
    if (typeof input !== "string" || !validType) {
      return NextResponse.json(
        { error: "Missing or invalid input / inputType" },
        { status: 400 }
      );
    }

    const threadId = randomUUID();
    const initialState = getInitialState(input, validType, accessToken, requestedSlideCount);
    console.log("[agent] Starting build, requestedSlideCount:", initialState.requestedSlideCount);
    const config = { configurable: { thread_id: threadId } };

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(JSON.stringify({ event: "thread_id", threadId }) + "\n"));

          const compiled = deckBuilderGraph;
          const graphStream = await compiled.stream(initialState, {
            ...config,
            streamMode: "updates",
          });

          for await (const chunk of graphStream) {
            controller.enqueue(encoder.encode(JSON.stringify(chunk) + "\n"));
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : "Unknown error";
          controller.enqueue(encoder.encode(JSON.stringify({ event: "error", message }) + "\n"));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

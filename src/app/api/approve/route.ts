import { NextResponse } from "next/server";
import { getValidAccessToken } from "@/lib/auth";
import { createPresentation } from "@/lib/googleSlides";
import type { DesignedSlide, Slide, SlideOutline } from "@/types";

/**
 * Map approved outline slides to DesignedSlide for the publisher (same as publisherAgent fallback).
 */
function slidesToPublish(outline: SlideOutline): DesignedSlide[] {
  const slides = [...(outline.slides ?? [])];

  // Ensure any slide marked as "closing" is last, preserving the order of the others.
  const closingIndex = slides.findIndex((s) => s.type === "closing");
  if (closingIndex !== -1 && closingIndex !== slides.length - 1) {
    const [closingSlide] = slides.splice(closingIndex, 1);
    slides.push(closingSlide);
  }

  return slides.map((s: Slide) => ({
    ...s,
    layout: "TITLE_AND_BODY",
    theme: "",
    imageQuery: s.imageQuery ?? "",
  }));
}

/**
 * POST { threadId: string, approvedOutline: SlideOutline }
 * Creates the Google Slides deck directly from the approved outline (bypasses graph resume so we always get a URL).
 */
export async function POST(request: Request) {
  try {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      return NextResponse.json(
        {
          error: "Your session has expired. Please sign in again.",
          redirect: "/api/auth?returnUrl=/review",
        },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { approvedOutline, templatePresentationId } = body as {
      threadId?: string;
      approvedOutline?: SlideOutline;
      templatePresentationId?: string | null;
    };
    if (!approvedOutline?.title || !Array.isArray(approvedOutline.slides)) {
      return NextResponse.json(
        { error: "Missing or invalid approvedOutline" },
        { status: 400 }
      );
    }

    const slides = slidesToPublish(approvedOutline);
    const title = approvedOutline.title;

    console.log("[approve] Publishing outline:", { title, slideCount: slides.length, template: !!templatePresentationId });
    const { id: presentationId, url: presentationUrl } = await createPresentation(
      slides,
      title,
      accessToken,
      templatePresentationId ?? undefined
    );
    console.log("[approve] Created presentation:", { presentationId, presentationUrl });

    return NextResponse.json({
      presentationId,
      presentationUrl,
      currentStep: "complete",
      error: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[approve] Publish failed:", message);
    if (err instanceof Error && err.stack) console.error("[approve] Stack:", err.stack);
    const isAuthError =
      message.includes("invalid authentication credentials") ||
      message.includes("401") ||
      message.includes("Unauthorized");
    if (isAuthError) {
      return NextResponse.json(
        {
          error: "Your session has expired. Please sign in again.",
          redirect: "/api/auth?returnUrl=/review",
        },
        { status: 401 }
      );
    }
    return NextResponse.json(
      {
        presentationId: "",
        presentationUrl: "",
        currentStep: "publish",
        error: `Publish failed: ${message}`,
      },
      { status: 200 }
    );
  }
}

"use client";

import { useRouter } from "next/navigation";
import { InputForm } from "@/components/InputForm";

export default function HomePage() {
  const router = useRouter();

  const handleBuild = (payload: {
    input: string;
    inputType: "prompt" | "pdf" | "url";
    requestedSlideCount?: number;
    templatePresentationId?: string;
  }) => {
    sessionStorage.setItem(
      "deckBuildPayload",
      JSON.stringify({
        input: payload.input,
        inputType: payload.inputType,
        requestedSlideCount: payload.requestedSlideCount,
        templatePresentationId: payload.templatePresentationId,
      })
    );
    router.push("/building");
  };

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="mb-2 text-3xl font-bold tracking-tight text-white">
          AI Deck Builder
        </h1>
        <p className="mb-12 text-neutral-400">
          Enter a topic, upload a PDF, or paste a URL to generate a Google Slides deck.
        </p>
        <div className="flex justify-center">
          <InputForm onBuild={handleBuild} />
        </div>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AgentProgress } from "@/components/AgentProgress";
import type { AgentStep } from "@/types";
import type { SlideOutline } from "@/types";

const NODE_TO_STEP: Record<string, AgentStep> = {
  intakeAgent: "intake",
  researchAgent: "research",
  outlineAgent: "awaiting_approval",
  slideWriterAgent: "slide_writer",
  designAgent: "design",
  publisherAgent: "publish",
};

export default function BuildingPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<AgentStep | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);

  useEffect(() => {
    const payloadRaw = sessionStorage.getItem("deckBuildPayload");
    if (!payloadRaw) {
      router.replace("/");
      return;
    }
    let payload: { input: string; inputType: "prompt" | "pdf" | "url"; requestedSlideCount?: number; templatePresentationId?: string };
    try {
      payload = JSON.parse(payloadRaw) as {
        input: string;
        inputType: "prompt" | "pdf" | "url";
        requestedSlideCount?: number;
        templatePresentationId?: string;
      };
    } catch {
      router.replace("/");
      return;
    }
    if (payload.templatePresentationId) {
      sessionStorage.setItem("deckTemplateId", payload.templatePresentationId);
    } else {
      // Clear any stale template from a previous run so the review page doesn't auto-fill it
      sessionStorage.removeItem("deckTemplateId");
    }

        let currentThreadId: string | null = null;
    let lastUrl: string | null = null;
    let lastTitle = "";
    let lastId = "";

    const abort = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: payload.input,
            inputType: payload.inputType,
            requestedSlideCount: payload.requestedSlideCount,
          }),
          signal: abort.signal,
        });
        if (res.status === 401) {
          const data = (await res.json().catch(() => ({}))) as { error?: string; redirect?: string };
          setError(data.error ?? "Your session has expired. Please sign in again.");
          if (data.redirect) {
            setTimeout(() => { window.location.href = data.redirect!; }, 1500);
            return;
          }
        }
        if (!res.ok || !res.body) {
          setError("Failed to start build");
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const data = JSON.parse(trimmed) as
                | { event: "thread_id"; threadId: string }
                | { event: "error"; message: string }
                | Record<string, Partial<{ outline: SlideOutline; presentationUrl: string; presentationId: string; currentStep: AgentStep }>>;
              if ("event" in data) {
                if (data.event === "thread_id") {
                  currentThreadId = data.threadId;
                  setThreadId(data.threadId);
                } else if (data.event === "error") {
                  setError(data.message);
                }
                continue;
              }
              const chunk = data as Record<string, unknown>;
              const oa = chunk.outlineAgent as { outline?: SlideOutline; title?: string } | undefined;
              if (oa?.outline) {
                sessionStorage.setItem("outline", JSON.stringify(oa.outline));
                sessionStorage.setItem("title", JSON.stringify(oa.title ?? oa.outline?.title ?? ""));
              }
              if (chunk.__interrupt__ !== undefined) {
                if (currentThreadId) sessionStorage.setItem("threadId", currentThreadId);
                router.push("/review");
                return;
              }
              const nodeName = Object.keys(data).find((k) => NODE_TO_STEP[k] && k !== "__interrupt__");
              if (nodeName && NODE_TO_STEP[nodeName]) {
                setCurrentStep(NODE_TO_STEP[nodeName]);
              }
              const update = nodeName ? (chunk[nodeName] as Record<string, unknown>) : undefined;
              const updateObj = update as Partial<{ outline: SlideOutline; presentationUrl: string; presentationId: string; currentStep: AgentStep }> | undefined;
              if (updateObj?.presentationUrl) lastUrl = updateObj.presentationUrl;
              if (updateObj?.presentationId) lastId = updateObj.presentationId ?? "";
              if (updateObj?.currentStep === "complete") setCurrentStep("complete");
              if (updateObj?.outline?.title) lastTitle = updateObj.outline.title;
            } catch {
              // skip malformed line
            }
          }
        }

        if (lastUrl) {
          sessionStorage.setItem("deckResultUrl", lastUrl);
          sessionStorage.setItem("deckResultId", lastId);
          sessionStorage.setItem("deckResultTitle", lastTitle);
          router.replace("/result");
        } else if (sessionStorage.getItem("outline") && currentThreadId) {
          sessionStorage.setItem("threadId", currentThreadId);
          router.push("/review");
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Build failed");
      }
    })();
    return () => abort.abort();
  }, [router]);

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16">
      <div className="mx-auto max-w-md">
        <h1 className="mb-8 text-2xl font-bold text-white">
          Building your deck
        </h1>
        <AgentProgress currentStep={currentStep} error={error} />
        {threadId && (
          <p className="mt-6 text-xs text-neutral-500">Thread: {threadId}</p>
        )}
      </div>
    </main>
  );
}

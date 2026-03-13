"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { OutlineEditor } from "@/components/OutlineEditor";
import type { SlideOutline } from "@/types";

const emptyOutline: SlideOutline = { title: "", slides: [] };

export default function ReviewPage() {
  const router = useRouter();
  const [outline, setOutline] = useState<SlideOutline>(emptyOutline);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [templatePresentationId, setTemplatePresentationId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const outlineRaw = sessionStorage.getItem("outline") ?? "null";
    const threadIdFromStorage = sessionStorage.getItem("threadId");
    const savedTemplate = sessionStorage.getItem("deckTemplateId");
    try {
      const parsed = JSON.parse(outlineRaw) as SlideOutline | null;
      if (!parsed || !threadIdFromStorage) {
        router.replace("/");
        return;
      }
      let title = parsed.title ?? "";
      try {
        const titleRaw = sessionStorage.getItem("title");
        if (titleRaw != null) title = (JSON.parse(titleRaw) as string) || title;
      } catch {
        // use parsed.title
      }
      const outline: SlideOutline = { ...parsed, title };
      setOutline(outline);
      setThreadId(threadIdFromStorage);
      if (savedTemplate) setTemplatePresentationId(savedTemplate);
    } catch {
      router.replace("/");
    }
  }, [router]);

  const handleApprove = async () => {
    if (!threadId) return;
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          threadId,
          approvedOutline: outline,
          templatePresentationId: templatePresentationId.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        redirect?: string;
        presentationUrl?: string;
        presentationId?: string;
      };
      if (res.status === 401 && data.redirect) {
        setIsSubmitting(false);
        setAuthError(data.error ?? "Your session has expired. Please sign in again.");
        setTimeout(() => { window.location.href = data.redirect!; }, 1500);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Approve failed");
      sessionStorage.setItem("deckResultUrl", data.presentationUrl ?? "");
      sessionStorage.setItem("deckResultId", data.presentationId ?? "");
      sessionStorage.setItem("deckResultTitle", outline.title);
      if (data.error) sessionStorage.setItem("deckResultError", data.error);
      else sessionStorage.removeItem("deckResultError");
      router.push("/result");
    } catch (e) {
      console.error(e);
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16">
      <div className="mx-auto max-w-2xl">
        {authError && (
          <div className="mb-6 rounded-lg border border-amber-500/50 bg-amber-500/10 px-4 py-3 text-amber-200">
            {authError} Redirecting to sign in…
          </div>
        )}
        <h1 className="mb-2 text-2xl font-bold text-white">
          Review your outline
        </h1>
        <p className="mb-8 text-neutral-400">
          Edit headlines and bullets, then approve to generate slides.
        </p>
        <div className="mb-6">
          <label htmlFor="template" className="mb-1 block text-sm font-medium text-neutral-300">
            Template presentation (theme & format) — pre-filled from initial settings; edit if needed
          </label>
          <input
            id="template"
            type="text"
            placeholder="Paste presentation URL or ID to use its theme and layout"
            value={templatePresentationId}
            onChange={(e) => setTemplatePresentationId(e.target.value)}
            className="w-full rounded border border-neutral-600 bg-neutral-900 px-3 py-2 text-white placeholder-neutral-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <OutlineEditor
          outline={outline}
          onChange={setOutline}
          onApprove={handleApprove}
          isSubmitting={isSubmitting}
        />
      </div>
    </main>
  );
}

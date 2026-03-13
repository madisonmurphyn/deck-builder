"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function ResultPage() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [slideCount, setSlideCount] = useState(0);
  const [pending, setPending] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    const u = sessionStorage.getItem("deckResultUrl");
    const t = sessionStorage.getItem("deckResultTitle");
    const err = sessionStorage.getItem("deckResultError");
    if (!u || u.trim() === "") {
      if (t) {
        setTitle(t);
        setPending(true);
        setPublishError(err);
        const outlineRaw = sessionStorage.getItem("outline") ?? sessionStorage.getItem("deckOutline");
        if (outlineRaw) {
          try {
            const outline = JSON.parse(outlineRaw) as { slides?: unknown[] };
            setSlideCount(Array.isArray(outline.slides) ? outline.slides.length : 0);
          } catch {
            setSlideCount(0);
          }
        }
      } else {
        router.replace("/");
      }
      return;
    }
    setUrl(u);
    setTitle(t ?? "Your deck");
    setPublishError(null);
    const outlineRaw = sessionStorage.getItem("outline") ?? sessionStorage.getItem("deckOutline");
    if (outlineRaw) {
      try {
        const outline = JSON.parse(outlineRaw) as { slides?: unknown[] };
        setSlideCount(Array.isArray(outline.slides) ? outline.slides.length : 0);
      } catch {
        setSlideCount(0);
      }
    }
  }, [router]);

  if (pending) {
    return (
      <main className="min-h-screen bg-neutral-950 px-4 py-16">
        <div className="mx-auto max-w-lg text-center">
          <h1 className="mb-2 text-2xl font-bold text-white">Outline approved</h1>
          <p className="mb-6 text-neutral-400">{title}</p>
          {publishError ? (
            <p className="mb-6 text-sm text-amber-400">
              {publishError}
            </p>
          ) : (
            <p className="mb-6 text-sm text-neutral-500">
              Slide generation and Google Slides publishing are not fully implemented yet.
              When ready, your deck link will appear here.
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              sessionStorage.removeItem("deckResultError");
              router.push("/");
            }}
            className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-500"
          >
            Build another
          </button>
        </div>
      </main>
    );
  }

  if (!url) return null;

  return (
    <main className="min-h-screen bg-neutral-950 px-4 py-16">
      <div className="mx-auto max-w-lg text-center">
        <h1 className="mb-2 text-2xl font-bold text-white">Deck ready</h1>
        <p className="mb-6 text-neutral-400">{title}</p>
        <p className="mb-4 text-sm text-neutral-500">
          {slideCount > 0 ? `${slideCount} slides` : ""}
        </p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-500"
        >
          Open in Google Slides
        </a>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="ml-4 rounded-lg border border-neutral-600 px-6 py-3 font-medium text-neutral-300 hover:bg-neutral-800"
        >
          Build another
        </button>
      </div>
    </main>
  );
}

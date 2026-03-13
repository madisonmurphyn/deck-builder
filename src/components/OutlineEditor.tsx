"use client";

import type { SlideOutline, Slide } from "@/types";

interface OutlineEditorProps {
  outline: SlideOutline;
  onChange: (outline: SlideOutline) => void;
  onApprove: () => void;
  isSubmitting?: boolean;
}

/**
 * Editable slide card list: headline and bullets editable per slide.
 * "Approve & Build" submits the edited outline.
 */
export function OutlineEditor({
  outline,
  onChange,
  onApprove,
  isSubmitting = false,
}: OutlineEditorProps) {
  const updateSlide = (index: number, updates: Partial<Slide>) => {
    const slides = [...outline.slides];
    slides[index] = { ...slides[index], ...updates };
    onChange({ ...outline, slides });
  };

  const updateHeadline = (index: number, headline: string) => {
    updateSlide(index, { headline });
  };

  const updateBullets = (index: number, bullets: string[]) => {
    updateSlide(index, { bullets });
  };

  const updateBullet = (slideIndex: number, bulletIndex: number, value: string) => {
    const slides = [...outline.slides];
    const bullets = [...(slides[slideIndex].bullets ?? [])];
    bullets[bulletIndex] = value;
    slides[slideIndex] = { ...slides[slideIndex], bullets };
    onChange({ ...outline, slides });
  };

  const addBullet = (slideIndex: number) => {
    const slides = [...outline.slides];
    const bullets = [...(slides[slideIndex].bullets ?? []), ""];
    slides[slideIndex] = { ...slides[slideIndex], bullets };
    onChange({ ...outline, slides });
  };

  const addSlide = () => {
    const slides = [...outline.slides];
    const nextNum = slides.length + 1;
    const newSlide: Slide = {
      slideNumber: nextNum,
      type: nextNum === 1 ? "title" : "content",
      headline: "",
      bullets: [],
      speakerNotes: "",
      imageQuery: undefined,
    };
    onChange({ ...outline, slides: [...slides, newSlide] });
  };

  const removeSlide = (index: number) => {
    const slides = outline.slides
      .filter((_, i) => i !== index)
      .map((s, i) => ({ ...s, slideNumber: i + 1 }));
    onChange({ ...outline, slides });
  };

  const removeBullet = (slideIndex: number, bulletIndex: number) => {
    const slides = [...outline.slides];
    const bullets = [...(slides[slideIndex].bullets ?? [])];
    bullets.splice(bulletIndex, 1);
    slides[slideIndex] = { ...slides[slideIndex], bullets };
    onChange({ ...outline, slides });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm text-neutral-400">Deck title</label>
        <input
          type="text"
          value={outline.title}
          onChange={(e) => onChange({ ...outline, title: e.target.value })}
          className="mt-1 w-full rounded-lg border border-neutral-600 bg-neutral-800 px-4 py-2 text-white focus:border-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-500"
        />
      </div>

      <div className="space-y-4">
        {outline.slides.map((slide, i) => (
          <div
            key={`${i}-${slide.slideNumber}`}
            className="rounded-lg border border-neutral-700 bg-neutral-800/50 p-4"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm text-neutral-400">
                Slide {slide.slideNumber} · {slide.type}
              </span>
              <button
                type="button"
                onClick={() => removeSlide(i)}
                className="rounded p-1.5 text-white hover:bg-white/10"
                title="Delete slide"
                aria-label="Delete slide"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
            </div>
            <input
              type="text"
              value={slide.headline}
              onChange={(e) => updateHeadline(i, e.target.value)}
              className="mb-2 w-full rounded border border-neutral-600 bg-neutral-800 px-3 py-2 text-lg font-semibold text-white focus:border-neutral-500 focus:outline-none"
              placeholder="Headline"
            />
            {(slide.type === "title" || slide.type === "closing") && (
              <div className="mb-3">
                <label className="mb-1 block text-xs text-neutral-500">Subtitle (optional)</label>
                <input
                  type="text"
                  value={slide.subtitle ?? ""}
                  onChange={(e) => updateSlide(i, { subtitle: e.target.value || undefined })}
                  className="w-full rounded border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-sm text-neutral-300 placeholder-neutral-500 focus:border-neutral-500 focus:outline-none"
                  placeholder="Short subtitle for title slide"
                />
              </div>
            )}
            <div className="space-y-2">
              {(slide.bullets ?? []).map((b, bi) => (
                <div key={bi} className="flex gap-2">
                  <input
                    type="text"
                    value={b}
                    onChange={(e) => updateBullet(i, bi, e.target.value)}
                    className="flex-1 rounded border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-sm text-neutral-200 focus:border-neutral-500 focus:outline-none"
                    placeholder="Bullet"
                  />
                  <button
                    type="button"
                    onClick={() => removeBullet(i, bi)}
                    className="shrink-0 rounded p-1.5 text-white hover:bg-white/10"
                    title="Delete bullet"
                    aria-label="Delete bullet"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => addBullet(i)}
                className="text-sm text-blue-400 hover:text-blue-300"
              >
                + Add bullet
              </button>
            </div>
            <div className="mt-3 space-y-2">
              <div>
                <label className="mb-1 block text-xs text-neutral-500">Suggested image (e.g. search phrase to elevate slide)</label>
                <input
                  type="text"
                  value={slide.imageQuery ?? ""}
                  onChange={(e) => updateSlide(i, { imageQuery: e.target.value.trim() || undefined })}
                  className="w-full rounded border border-neutral-600 bg-neutral-800 px-3 py-1.5 text-sm text-neutral-300 placeholder-neutral-500 focus:border-neutral-500 focus:outline-none"
                  placeholder="e.g. professional team in modern office"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-500">Optional: upload reference image</label>
                <input
                  type="file"
                  accept="image/*"
                  className="block w-full text-xs text-neutral-400 file:mr-3 file:rounded-md file:border-0 file:bg-neutral-700 file:px-3 file:py-1.5 file:text-neutral-50"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    // Simple behavior: if no imageQuery yet, prefill it with the file name so the user can refine it.
                    if (!slide.imageQuery) {
                      updateSlide(i, { imageQuery: file.name });
                    }
                  }}
                />
              </div>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={addSlide}
          className="w-full rounded-lg border border-dashed border-neutral-600 py-3 text-sm text-neutral-400 hover:border-neutral-500 hover:text-neutral-300"
        >
          + Add slide
        </button>
      </div>

      <button
        type="button"
        onClick={onApprove}
        disabled={isSubmitting}
        className="w-full rounded-lg bg-green-600 px-4 py-3 font-medium text-white hover:bg-green-500 disabled:opacity-50"
      >
        Approve & Build
      </button>
    </div>
  );
}

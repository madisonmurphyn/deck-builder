import type { Slide } from "@/types";

interface SlidePreviewProps {
  slide: Slide;
}

/**
 * Read-only card showing a single slide's headline and bullets.
 */
export function SlidePreview({ slide }: SlidePreviewProps) {
  return (
    <div className="rounded-lg border border-neutral-700 bg-neutral-800/50 p-4 text-left">
      <div className="mb-2 text-sm font-medium text-neutral-400">
        Slide {slide.slideNumber} · {slide.type}
      </div>
      <h3 className="mb-2 text-lg font-semibold text-white">{slide.headline}</h3>
      {slide.bullets.length > 0 && (
        <ul className="list-inside list-disc space-y-1 text-sm text-neutral-300">
          {slide.bullets.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

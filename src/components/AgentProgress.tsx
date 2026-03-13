"use client";

import type { AgentStep } from "@/types";

const STEPS: AgentStep[] = [
  "intake",
  "research",
  "outline",
  "awaiting_approval",
  "slide_writer",
  "design",
  "publish",
  "complete",
];

function stepLabel(step: AgentStep): string {
  return step
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

interface AgentProgressProps {
  currentStep: AgentStep | null;
  error?: string | null;
}

/**
 * Vertical stepper showing all 7 agent steps and current progress.
 */
export function AgentProgress({ currentStep, error }: AgentProgressProps) {
  const currentIndex = currentStep
    ? STEPS.indexOf(currentStep)
    : -1;

  return (
    <div className="flex flex-col gap-0">
      {STEPS.map((step, i) => {
        const isActive = currentStep === step;
        const isPast = currentIndex > i;
        const isFuture = currentIndex < i;
        return (
          <div key={step} className="flex items-start gap-4">
            <div className="flex flex-col items-center">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${
                  isActive
                    ? "bg-blue-600 text-white"
                    : isPast
                      ? "bg-neutral-600 text-neutral-300"
                      : "border border-neutral-600 bg-neutral-800 text-neutral-500"
                }`}
              >
                {isPast ? "✓" : i + 1}
              </div>
              {i < STEPS.length - 1 && (
                <div
                  className={`w-0.5 flex-1 py-1 ${
                    isPast ? "bg-neutral-600" : "bg-neutral-700"
                  }`}
                  style={{ minHeight: 24 }}
                />
              )}
            </div>
            <div
              className={`pb-6 ${isFuture ? "text-neutral-500" : "text-neutral-200"}`}
            >
              <span className="font-medium">{stepLabel(step)}</span>
              {isActive && (
                <span className="ml-2 text-sm text-blue-400">In progress…</span>
              )}
            </div>
          </div>
        );
      })}
      {error && (
        <p className="mt-4 text-sm text-red-400">{error}</p>
      )}
    </div>
  );
}

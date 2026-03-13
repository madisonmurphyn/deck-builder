"use client";

import { useState } from "react";

export type InputTab = "topic" | "pdf" | "url";

const SLIDE_COUNT_OPTIONS = [5, 6, 8, 10, 12] as const;

interface InputFormProps {
  onBuild: (payload: {
    input: string;
    inputType: "prompt" | "pdf" | "url";
    requestedSlideCount?: number;
    templatePresentationId?: string;
  }) => void;
  isBuilding?: boolean;
}

/**
 * Tabbed input: Topic (prompt), Upload PDF, or URL.
 * User can choose how many slides they want; outline will be fully thought out for that count.
 */
export function InputForm({ onBuild, isBuilding = false }: InputFormProps) {
  const [activeTab, setActiveTab] = useState<InputTab>("topic");
  const [topic, setTopic] = useState("");
  const [url, setUrl] = useState("");
  const [pdfBase64, setPdfBase64] = useState<string>("");
  const [slideCount, setSlideCount] = useState<number>(8);
  const [templateId, setTemplateId] = useState("");

  const buildPayload = () => ({ requestedSlideCount: slideCount, templatePresentationId: templateId.trim() || undefined });

  const handleTopicSubmit = () => {
    const trimmed = topic.trim();
    if (!trimmed) return;
    onBuild({ input: trimmed, inputType: "prompt", ...buildPayload() });
  };

  const handleUrlSubmit = () => {
    const trimmed = url.trim();
    if (!trimmed) return;
    onBuild({ input: trimmed, inputType: "url", ...buildPayload() });
  };

  const handlePdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const commaIndex = dataUrl.indexOf(",");
      const base64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;
      setPdfBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handlePdfSubmit = () => {
    if (!pdfBase64) return;
    onBuild({ input: pdfBase64, inputType: "pdf", ...buildPayload() });
  };

  return (
    <div className="w-full max-w-xl rounded-xl border border-neutral-700 bg-neutral-900/80 p-6 shadow-xl">
      <div className="mb-4 space-y-4 border-b border-neutral-700 pb-4">
        <div className="flex items-center gap-3">
          <span className="text-sm text-neutral-400">Number of slides:</span>
          <select
            value={slideCount}
            onChange={(e) => setSlideCount(Number(e.target.value))}
            className="rounded-lg border border-neutral-600 bg-neutral-800 px-3 py-2 text-sm text-white focus:border-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-500"
          >
            {SLIDE_COUNT_OPTIONS.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="template-initial" className="mb-1 block text-sm text-neutral-400">
            Optional: template presentation (theme & format)
          </label>
          <input
            id="template-initial"
            type="text"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
            placeholder="Paste presentation URL or ID"
            className="w-full rounded-lg border border-neutral-600 bg-neutral-800 px-3 py-2 text-sm text-white placeholder-neutral-500 focus:border-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-500"
          />
        </div>
      </div>
      <div className="mb-4 flex gap-2 border-b border-neutral-700 pb-2">
        {(["topic", "pdf", "url"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-4 py-2 text-sm font-medium capitalize transition-colors ${
              activeTab === tab
                ? "bg-neutral-600 text-white"
                : "text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
            }`}
          >
            {tab === "topic" ? "Topic" : tab === "pdf" ? "Upload PDF" : "URL"}
          </button>
        ))}
      </div>

      {activeTab === "topic" && (
        <div className="space-y-4">
          <label className="block text-sm text-neutral-400">
            What should your deck be about?
          </label>
          <textarea
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. Q4 product launch strategy"
            className="w-full rounded-lg border border-neutral-600 bg-neutral-800 px-4 py-3 text-white placeholder-neutral-500 focus:border-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-500"
            rows={4}
          />
          <button
            type="button"
            onClick={handleTopicSubmit}
            disabled={!topic.trim() || isBuilding}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            Build My Deck
          </button>
        </div>
      )}

      {activeTab === "url" && (
        <div className="space-y-4">
          <label className="block text-sm text-neutral-400">
            Enter a URL to turn into a deck
          </label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-neutral-600 bg-neutral-800 px-4 py-3 text-white placeholder-neutral-500 focus:border-neutral-500 focus:outline-none focus:ring-1 focus:ring-neutral-500"
          />
          <button
            type="button"
            onClick={handleUrlSubmit}
            disabled={!url.trim() || isBuilding}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            Build My Deck
          </button>
        </div>
      )}

      {activeTab === "pdf" && (
        <div className="space-y-4">
          <label className="block text-sm text-neutral-400">
            Upload a PDF to extract and build a deck
          </label>
          <input
            type="file"
            accept=".pdf"
            onChange={handlePdfSelect}
            className="block w-full text-sm text-neutral-400 file:mr-4 file:rounded-lg file:border-0 file:bg-neutral-600 file:px-4 file:py-2 file:text-white"
          />
          {pdfBase64 && (
            <>
              <p className="text-xs text-neutral-500">PDF ready</p>
              <button
                type="button"
                onClick={handlePdfSubmit}
                disabled={isBuilding}
                className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                Build My Deck
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

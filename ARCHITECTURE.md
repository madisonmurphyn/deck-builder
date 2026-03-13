# Deck Builder — Multi-Agent Architecture

## Overview

A human-in-the-loop multi-agent system that accepts a topic, PDF, or URL as input and produces a fully built Google Slides deck. Built with LangGraph.js, Next.js, Gemini Flash, and the Google Slides API.

---

## Agent Roster

### 1. Intake Agent
- **Role:** Normalize all input types into a single clean text corpus
- **Accepts:** Raw text/topic prompt, PDF buffer, or URL string
- **Outputs:** `{ corpus: string, inputType: "prompt" | "pdf" | "url", title: string }`
- **Tools:** `pdf-parse` (PDF extraction), Firecrawl (URL scraping)

### 2. Research Agent
- **Role:** Enrich the corpus with supporting facts, stats, and context
- **Triggered when:** `inputType === "prompt"` (skipped for PDF/URL uploads)
- **Outputs:** `{ enrichedCorpus: string, sources: string[] }`
- **Tools:** Tavily Search API

### 3. Outline Agent
- **Role:** Synthesize the corpus into a structured slide outline
- **Outputs:**
```json
{
  "title": "Deck title",
  "slides": [
    {
      "slideNumber": 1,
      "type": "title",
      "headline": "...",
      "bullets": [],
      "speakerNotes": "..."
    }
  ]
}
```
- **Slide types:** `title | content | two-column | quote | chart | closing`

### 4. ⛔ HUMAN CHECKPOINT
- User reviews and edits the outline in the UI before continuing
- LangGraph `interrupt()` pauses the graph here
- User can: edit headlines, reorder slides, delete slides, add slides
- On approval, graph resumes with the edited outline

### 5. Slide Writer Agent
- **Role:** Expand the approved outline into full slide content
- **Outputs:** Complete slide objects with polished headlines, body copy, and speaker notes

### 6. Design Agent
- **Role:** Assign layout types, color themes, and visual recommendations per slide
- **Outputs:** Slide objects annotated with `{ layout, theme, imageQuery }`

### 7. Publisher Agent
- **Role:** Call the Google Slides API to build the deck
- **Steps:** Create presentation → apply theme → insert slides → format content
- **Outputs:** `{ presentationId: string, url: string }`

---

## LangGraph State Schema

```typescript
interface DeckBuilderState {
  // Input
  rawInput: string;
  inputType: "prompt" | "pdf" | "url";

  // Agent outputs
  corpus: string;
  enrichedCorpus: string;
  sources: string[];
  outline: SlideOutline;
  approvedOutline: SlideOutline;
  slides: Slide[];
  designedSlides: DesignedSlide[];

  // Output
  presentationId: string;
  presentationUrl: string;

  // Control
  humanApproved: boolean;
  error: string | null;
  currentStep: AgentStep;
}

type AgentStep =
  | "intake"
  | "research"
  | "outline"
  | "awaiting_approval"
  | "slide_writer"
  | "design"
  | "publish"
  | "complete";
```

---

## Graph Flow

```
[START]
   ↓
intakeAgent
   ↓
researchAgent (conditional: skip if PDF or URL)
   ↓
outlineAgent
   ↓
⛔ interrupt() — awaiting human approval
   ↓
slideWriterAgent
   ↓
designAgent
   ↓
publisherAgent
   ↓
[END] → return Google Slides URL
```

---

## Project Structure

```
deck-builder/
├── src/
│   ├── app/
│   │   ├── page.tsx                  # Landing / input page
│   │   ├── review/
│   │   │   └── page.tsx              # Outline review + approval UI
│   │   ├── building/
│   │   │   └── page.tsx              # Progress page (streaming agent steps)
│   │   ├── result/
│   │   │   └── page.tsx              # Final deck link + summary
│   │   └── api/
│   │       ├── agent/
│   │       │   └── route.ts          # Main LangGraph invocation endpoint
│   │       ├── approve/
│   │       │   └── route.ts          # Resume graph after human approval
│   │       └── upload/
│   │           └── route.ts          # PDF upload handler
│   ├── agents/
│   │   ├── graph.ts                  # LangGraph graph definition
│   │   ├── state.ts                  # State schema + types
│   │   ├── intakeAgent.ts
│   │   ├── researchAgent.ts
│   │   ├── outlineAgent.ts
│   │   ├── slideWriterAgent.ts
│   │   ├── designAgent.ts
│   │   └── publisherAgent.ts
│   ├── lib/
│   │   ├── gemini.ts                 # Gemini Flash client
│   │   ├── tavily.ts                 # Tavily search client
│   │   ├── googleSlides.ts           # Google Slides API client
│   │   ├── firecrawl.ts              # Firecrawl scraping client
│   │   └── supabase.ts               # Supabase client
│   ├── components/
│   │   ├── InputForm.tsx             # Topic / PDF / URL input
│   │   ├── OutlineEditor.tsx         # Human-in-the-loop review UI
│   │   ├── AgentProgress.tsx         # Step-by-step progress indicator
│   │   └── SlidePreview.tsx          # Preview card per slide
│   └── types/
│       └── index.ts                  # Shared TypeScript types
├── .env.local
├── ARCHITECTURE.md
└── CURSOR_PROMPT.md
```

---

## Environment Variables

```bash
GEMINI_API_KEY=
TAVILY_API_KEY=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback
FIRECRAWL_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

---

## Key Dependencies

```bash
npm install @langchain/langgraph @langchain/google-genai @langchain/core
npm install @google-cloud/local-auth googleapis
npm install @supabase/supabase-js
npm install pdf-parse
npm install tavily
```

---

## Interview Talking Points

- **LangGraph interrupt/resume** — pausing a stateful graph for human input, then resuming with modified state
- **Conditional edges** — skipping the Research Agent based on input type
- **Streaming agent progress** — using Next.js App Router streaming to show real-time step updates
- **Google Slides API** — programmatic deck creation with layout and theme management
- **Multi-modal input normalization** — unified corpus from three different input types

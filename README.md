## Deck Builder

AI‑assisted deck builder for interview and customer presentations.  
You provide a topic (prompt, URL, or PDF), optional Google Slides template, slide count, and the app:

- researches and creates a full slide outline,
- lets you review and edit slide titles, bullets, subtitles, and image suggestions,
- then publishes a Google Slides deck using either a clean default layout or a custom template deck.

Built with **Next.js App Router**, **LangGraph + Gemini**, and the **Google Slides / Drive APIs**.

---

## Features

- **Guided intake**
  - Input types: free‑text prompt, URL, or PDF upload.
  - Choose requested slide count (e.g. 5–12).
  - Optional Google Slides template URL/ID (for theme + layout).

- **Agent pipeline**
  - `intakeAgent` – normalizes input, extracts working title.
  - `researchAgent` – gathers supporting context via Tavily/Firecrawl.
  - `outlineAgent` – generates a complete outline: slide type, headline, optional subtitle, bullets, speaker notes, image suggestion.
  - `slideWriterAgent` / `designAgent` – (future) richer slide copy / design tweaks.
  - `publisherAgent` – hands off to the Google Slides publisher.

- **Outline review UI**
  - Edit **deck title**.
  - Per‑slide:
    - Type label (`title`, `content`, `two-column`, `closing`, …).
    - Headline.
    - Optional subtitle (for title/closing slides).
    - Bullets with add/delete controls.
    - Suggested image query + optional local image upload helper.
  - Add/remove slides.

- **Google Slides publishing**
  - If no template is provided:
    - Creates a clean deck using standard `TITLE` / `TITLE_AND_BODY` layouts.
  - If a template deck is provided:
    - Copies the template presentation via Drive.
    - Treats slide **1** as a **title/closing pattern** and slide **2** as a **content pattern**.
    - For each slide in your approved outline:
      - Duplicates the appropriate pattern slide.
      - Replaces template placeholders with live data:
        - Title/closing pattern: `{{headline}}`, `{{subtitle}}`, `{{image_caption}}`.
        - Content pattern: `{{title}}`, `{{bullets}}`.
    - Deletes the original pattern slides and reorders duplicates to match your outline
      (ensuring the closing slide is last).

---

## Requirements

- Node.js 20+
- A Google Cloud project with:
  - OAuth 2.0 Client ID (Web application)
  - Slides API and Drive API enabled
- Environment variables in `.env.local` (not committed):

```bash
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3000/api/auth/callback
TAVILY_API_KEY=...
FIRECRAWL_API_KEY=...
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

---

## Running locally

Install dependencies and start the dev server:

```bash
npm install
npm run dev
```

Then open `http://localhost:3000` in your browser.

Sign in with Google (Slides/Drive scopes) when prompted so the app can create decks in your Drive.

---

## Template decks

You can optionally pass a **Google Slides template URL or ID** on the home page.  
For best results:

- Create a small template deck with at least **two slides**:
  - **Slide 1 – title/closing pattern**: text shapes containing  
    `{{headline}}`, `{{subtitle}}`, `{{image_caption}}`.
  - **Slide 2 – content pattern**: text shapes containing  
    `{{title}}`, `{{bullets}}`.
- Style fonts, colors, positions, and shapes exactly how you want them.
- Logos and decorative shapes can live on either:
  - the pattern slides themselves, or
  - the master/layouts (via *View → Theme builder*).

When you approve an outline with a template configured, the publisher will:

- Duplicate slide 1 for any `title` or `closing` slides and fill the title placeholders.
- Duplicate slide 2 for all other slides and fill title + bullets.
- Keep all your shapes/images and spacing from the template.

---

## Project structure (high level)

- `src/app/`
  - `page.tsx` – entry page with the intake form.
  - `building/page.tsx` – streaming agent progress view.
  - `review/page.tsx` – outline review + approval.
  - `result/page.tsx` – final “deck created” view.
  - `api/agent/route.ts` – starts the LangGraph run and streams updates.
  - `api/approve/route.ts` – publishes the approved outline to Google Slides.
  - `api/auth/route.ts` / `api/auth/callback/route.ts` – Google OAuth.
- `src/agents/` – LangGraph nodes (intake, research, outline, publisher, etc.).
- `src/components/` – UI components (`InputForm`, `OutlineEditor`, `AgentProgress`, `SlidePreview`).
- `src/lib/`
  - `googleSlides.ts` – all Slides/Drive logic, including template‑pattern publishing.
  - `gemini.ts`, `tavily.ts`, `firecrawl.ts` – model + retrieval helpers.
  - `auth.ts` – token handling and refresh.
- `src/types/` – shared types for state and slides.

---

## Deploying

You can deploy this like any standard Next.js App Router project (e.g. Vercel, Render, Fly.io).  
Make sure to configure the same environment variables and OAuth redirect URI in both Google Cloud and your hosting provider.

import { google } from "googleapis";
import type { DesignedSlide } from "@/types";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? "";
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? "";
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI ?? "http://localhost:3000/api/auth/callback";

function getAuth(accessToken: string) {
  const oauth2 = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI
  );
  oauth2.setCredentials({ access_token: accessToken });
  return oauth2;
}

function getSlidesClient(accessToken: string) {
  return google.slides({ version: "v1", auth: getAuth(accessToken) });
}

function getDriveClient(accessToken: string) {
  return google.drive({ version: "v3", auth: getAuth(accessToken) });
}

/**
 * Extract presentation ID from a URL or return the string if it's already an ID.
 * e.g. "https://docs.google.com/presentation/d/ABC123/edit" -> "ABC123"
 */
export function parsePresentationId(input: string | null | undefined): string | null {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();
  const match = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  return trimmed.length > 10 ? trimmed : null; // assume raw ID if long enough
}

/**
 * Create a new Google Slides presentation from designed slides.
 * If templatePresentationId is provided, copies that presentation first (theme/format) then replaces content.
 * Otherwise creates a blank presentation.
 */
export async function createPresentation(
  slides: DesignedSlide[],
  title: string,
  accessToken: string,
  templatePresentationId?: string | null
): Promise<{ id: string; url: string }> {
  const slidesApi = getSlidesClient(accessToken);
  const presentationTitle = title || "Untitled Presentation";
  let presentationId: string;

  // Only use a template when explicitly provided by the user.
  const templateId = parsePresentationId(templatePresentationId ?? undefined);
  if (templateId) {
    const drive = getDriveClient(accessToken);
    try {
      const { data: copy } = await drive.files.copy({
        fileId: templateId,
        requestBody: { name: presentationTitle },
        supportsAllDrives: true,
      });
      presentationId = copy.id!;
      if (!presentationId) throw new Error("Drive copy did not return an ID");
      console.log("[googleSlides] Copied template", templateId, "->", presentationId);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      const isNotFound = msg.includes("File not found") || msg.includes("404") || (err as { code?: number })?.code === 404;
      if (isNotFound) {
        throw new Error(
          "Template presentation not found or not accessible. " +
            "Make sure the file is in your Google Drive or shared with you (Viewer access is enough), " +
            "and that you're signed in with that same Google account. " +
            "If you added the template recently, try signing in again."
        );
      }
      throw err;
    }

    // Pattern-based template mode:
    // - Keep the existing slides in the copied template
    // - Treat slide 1 as the title pattern ({{headline}}, {{subtitle}}, {{image_caption}})
    // - Treat slide 2 as the content pattern ({{title}}, {{bullets}})
    // - Duplicate those pattern slides for each DesignedSlide and replace the {{...}} tokens
    const { data: templatePreso } = await slidesApi.presentations.get({ presentationId });
    const patternSlides = templatePreso.slides ?? [];
    if (!patternSlides.length) {
      throw new Error("Template presentation has no slides to use as patterns");
    }

    const titlePatternId = patternSlides[0]?.objectId ?? null;
    const contentPatternId = patternSlides[1]?.objectId ?? titlePatternId;
    if (!titlePatternId || !contentPatternId) {
      throw new Error("Template presentation is missing required pattern slides");
    }

    if (slides.length === 0) {
      return {
        id: presentationId,
        url: `https://docs.google.com/presentation/d/${presentationId}`,
      };
    }

    // 1) Duplicate pattern slides:
    //    - slides with type \"title\" or \"closing\" use the title pattern
    //    - all other slides use the content pattern
    const duplicateRequests: object[] = [];
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const useTitlePattern = slide.type === "title" || slide.type === "closing";
      duplicateRequests.push({
        duplicateObject: {
          objectId: useTitlePattern ? titlePatternId : contentPatternId,
        },
      });
    }

    const dupResp = await slidesApi.presentations.batchUpdate({
      presentationId,
      requestBody: { requests: duplicateRequests },
    });
    const dupReplies = dupResp.data.replies ?? [];
    const newSlideIds = dupReplies
      .map((r: { duplicateObject?: { objectId?: string } }) => r.duplicateObject?.objectId)
      .filter((id): id is string => !!id);

    // 2) Replace {{...}} tokens on each duplicated slide
    const replaceRequests: object[] = [];
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const slideId = newSlideIds[i];
      if (!slideId) continue;

      const bullets = slide.bullets ?? [];
      const bulletText = bullets.length
        ? bullets
            .map((b) => (b && b.trim() ? `• ${b.trim()}` : ""))
            .filter(Boolean)
            .join("\n")
        : "";
      let headline = (slide.headline ?? "").trim();
      // Conservative clamp so title text doesn't run off the slide; template controls font size.
      if (headline.length > 50) {
        headline = `${headline.slice(0, 49).trimEnd()}…`;
      }
      const subtitle = (slide.subtitle ?? "").trim();
      const imageCaption = (slide.imageQuery ?? "").trim();

      const isTitleLike = slide.type === "title" || slide.type === "closing";

      // Title / closing slide pattern
      if (isTitleLike) {
        replaceRequests.push(
          {
            replaceAllText: {
              containsText: { text: "{{headline}}", matchCase: true },
              replaceText: headline || "",
              pageObjectIds: [slideId],
            },
          },
          {
            replaceAllText: {
              containsText: { text: "{{subtitle}}", matchCase: true },
              replaceText: subtitle || "",
              pageObjectIds: [slideId],
            },
          },
          {
            replaceAllText: {
              containsText: { text: "{{image_caption}}", matchCase: true },
              replaceText: imageCaption || "",
              pageObjectIds: [slideId],
            },
          }
        );
      } else {
        // Content slide pattern
        replaceRequests.push(
          {
            replaceAllText: {
              containsText: { text: "{{title}}", matchCase: true },
              replaceText: headline || "",
              pageObjectIds: [slideId],
            },
          },
          {
            replaceAllText: {
              containsText: { text: "{{bullets}}", matchCase: true },
              replaceText: bulletText || "",
              pageObjectIds: [slideId],
            },
          }
        );
      }
    }

    if (replaceRequests.length > 0) {
      await slidesApi.presentations.batchUpdate({
        presentationId,
        requestBody: { requests: replaceRequests },
      });
    }

    // Optionally remove the original pattern slides so only generated slides remain
    const deletePatternRequests: object[] = [];
    if (titlePatternId) deletePatternRequests.push({ deleteObject: { objectId: titlePatternId } });
    if (contentPatternId && contentPatternId !== titlePatternId) {
      deletePatternRequests.push({ deleteObject: { objectId: contentPatternId } });
    }
    if (deletePatternRequests.length > 0) {
      await slidesApi.presentations.batchUpdate({
        presentationId,
        requestBody: { requests: deletePatternRequests },
      });
    }

    // 3) Ensure slide order matches the outline order (including closing last).
    // newSlideIds is already in the same order as `slides`, but duplication/deletion
    // can leave them scattered in the deck. We now reposition them explicitly.
    const reorderRequests: object[] = [];
    newSlideIds.forEach((id, index) => {
      reorderRequests.push({
        updateSlidesPosition: {
          slideObjectIds: [id],
          insertionIndex: index,
        },
      });
    });
    if (reorderRequests.length > 0) {
      await slidesApi.presentations.batchUpdate({
        presentationId,
        requestBody: { requests: reorderRequests },
      });
    }

    return {
      id: presentationId,
      url: `https://docs.google.com/presentation/d/${presentationId}`,
    };
  } else {
    const { data: presentation } = await slidesApi.presentations.create({
      requestBody: { title: presentationTitle },
    });
    presentationId = presentation.presentationId!;
    if (!presentationId) throw new Error("Slides API did not return a presentation ID");
  }

  // b. Get default slide object IDs and delete default slides
  const { data: fullPreso } = await slidesApi.presentations.get({
    presentationId,
  });
  const defaultSlides = fullPreso.slides ?? [];
  const deleteRequests = defaultSlides
    .filter((s) => s.objectId)
    .map((s) => ({ deleteObject: { objectId: s.objectId! } }));

  if (deleteRequests.length > 0) {
    await slidesApi.presentations.batchUpdate({
      presentationId,
      requestBody: { requests: deleteRequests },
    });
  }

  if (slides.length === 0) {
    return {
      id: presentationId,
      url: `https://docs.google.com/presentation/d/${presentationId}`,
    };
  }

  // Create slides with layout only (no placeholderIdMappings — layout placeholders vary by theme)
  const createRequests: object[] = [];
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const slideId = `slide_${i}`;
    const isTitleOnly =
      slide.type === "title" || !(slide.bullets?.length) || slide.slideNumber === 1;
    createRequests.push({
      createSlide: {
        insertionIndex: i,
        objectId: slideId,
        slideLayoutReference: {
          predefinedLayout: isTitleOnly ? "TITLE" : "TITLE_AND_BODY",
        },
      },
    });
  }

  const createResponse = await slidesApi.presentations.batchUpdate({
    presentationId,
    requestBody: { requests: createRequests },
  });
  const replies = createResponse.data.replies ?? [];
  const slideObjectIds = replies
    .map((r: { createSlide?: { objectId?: string } }) => r.createSlide?.objectId)
    .filter(Boolean) as string[];
  console.log("[googleSlides] Slides created, objectIds:", slideObjectIds);

  // Get the presentation to discover placeholder object IDs on each slide
  const { data: preso } = await slidesApi.presentations.get({ presentationId });
  const slidePages = preso.slides ?? [];

  const EMU_PER_PT = 12700;
  type TransformSize = {
    transform: { translateX: number; translateY: number; scaleX: number; scaleY: number; shearX: number; shearY: number; unit: string };
    size: { width: number; height: number; unit: string };
  };
  type PlaceholderInfo = {
    titleId: string | null;
    bodyId: string | null;
    notesObjectId: string | null;
    /** Title box bottom (translateY + height) in EMU, for spacing body below */
    titleBottomEmu: number | null;
    /** Body element transform/size for moving it down if overlapping */
    bodyTransformSize: TransformSize | null;
  };
  const placeholderIds: PlaceholderInfo[] = [];

  for (let i = 0; i < slidePages.length; i++) {
    const page = slidePages[i];
    const pageId = page.objectId ?? "";
    let titleId: string | null = null;
    let titleArea = 0;
    let bodyId: string | null = null;
    let notesObjectId: string | null = null;
    let bodyArea = 0;
    const typesFound: string[] = [];
    const textShapes: { objectId: string; area: number }[] = [];
    const elementData = new Map<string, TransformSize>();
    // Discover title/body placeholders on the slide itself
    for (const el of page.pageElements ?? []) {
      if (!el.objectId) continue;
      const shape = (el as { shape?: { placeholder?: { type?: string }; text?: unknown } }).shape;
      const ph = shape?.placeholder ?? (el as { placeholder?: { type?: string } }).placeholder;
      const size = (el as { size?: { width?: { magnitude?: number }; height?: { magnitude?: number }; width?: { unit?: string }; height?: { unit?: string } } }).size;
      const transform = (el as { transform?: { translateX?: number; translateY?: number; scaleX?: number; scaleY?: number; shearX?: number; shearY?: number; unit?: string } }).transform;
      const area =
        size && typeof size.width?.magnitude === "number" && typeof size.height?.magnitude === "number"
          ? size.width.magnitude * size.height.magnitude
          : 0;
      if (transform && size?.width?.magnitude != null && size?.height?.magnitude != null) {
        const u = transform.unit ?? "EMU";
        elementData.set(el.objectId, {
          transform: {
            translateX: transform.translateX ?? 0,
            translateY: transform.translateY ?? 0,
            scaleX: transform.scaleX ?? 1,
            scaleY: transform.scaleY ?? 1,
            shearX: transform.shearX ?? 0,
            shearY: transform.shearY ?? 0,
            unit: u,
          },
          size: {
            width: size.width.magnitude,
            height: size.height.magnitude,
            unit: (size as { width?: { unit?: string } }).width?.unit ?? "EMU",
          },
        });
      }
      if (ph) {
        const t = ph.type ?? "";
        typesFound.push(t);
        if (["TITLE", "CENTERED_TITLE"].includes(t) && area >= titleArea) {
          titleId = el.objectId;
          titleArea = area;
        }
        if (["BODY", "SUBTITLE"].includes(t) && area >= bodyArea) {
          bodyId = el.objectId;
          bodyArea = area;
        }
      }
      if (shape?.text !== undefined) {
        textShapes.push({ objectId: el.objectId, area });
      }
    }

    // Discover the associated speaker notes shape for this slide
    const notesPage = (page.slideProperties as { notesPage?: { notesProperties?: { speakerNotesObjectId?: string } } } | undefined)
      ?.notesPage;
    notesObjectId = notesPage?.notesProperties?.speakerNotesObjectId ?? null;

    // When using a template, only use explicit BODY/SUBTITLE for body — never fall back to
    // "largest text shape", which can pick caption/footer boxes (e.g. Confidential, Copyright)
    // and cause jumbled or overlapping text.
    const useTemplate = !!templateId;
    if (!useTemplate && !bodyId && textShapes.length > 0) {
      const nonTitle = textShapes.filter((t) => t.objectId !== titleId);
      const candidates = nonTitle.length > 0 ? nonTitle : textShapes;
      let best = candidates[0];
      for (const c of candidates) {
        if (c.area > best.area) best = c;
      }
      bodyId = best.objectId;
    }

    // When using a template, don't promote body to title; use only TITLE/CENTERED_TITLE for title.
    // If the template's title placeholder is a narrow strip, put the headline in the body box instead
    // so we don't get vertical/jumbled text.
    const MIN_TITLE_WIDTH_EMU = 150 * EMU_PER_PT; // ~150pt minimum width for a usable title box
    if (useTemplate && titleId && bodyId && bodyId !== titleId) {
      const titleData = elementData.get(titleId);
      if (titleData) {
        const titleWidthEmu = titleData.size.unit === "PT" ? titleData.size.width * EMU_PER_PT : titleData.size.width;
        if (titleWidthEmu < MIN_TITLE_WIDTH_EMU) {
          titleId = bodyId;
          bodyId = null;
        }
      }
    } else if (!useTemplate) {
      const hasCenteredTitle = typesFound.includes("CENTERED_TITLE");
      if (bodyId && (!titleId || (!hasCenteredTitle && bodyArea > titleArea * 1.4))) {
        titleId = bodyId;
      }
    }

    const toEmu = (val: number, unit: string) => (unit === "PT" ? val * EMU_PER_PT : val);
    let titleBottomEmu: number | null = null;
    let bodyTransformSize: TransformSize | null = null;
    if (titleId) {
      const td = elementData.get(titleId);
      if (td) {
        const ty = toEmu(td.transform.translateY, td.transform.unit);
        const h = toEmu(td.size.height, td.size.unit);
        titleBottomEmu = ty + h;
      }
    }
    if (bodyId && bodyId !== titleId) {
      bodyTransformSize = elementData.get(bodyId) ?? null;
    }

    console.log(
      "[googleSlides] Slide",
      i,
      "pageId:",
      pageId,
      "placeholder types:",
      typesFound,
      "-> titleId:",
      titleId ?? "none",
      "bodyId:",
      bodyId ?? "none",
      "notesObjectId:",
      notesObjectId ?? "none"
    );
    placeholderIds.push({ titleId, bodyId, notesObjectId, titleBottomEmu, bodyTransformSize });
  }

  // Tighter limit when using a template to avoid overflow in fixed layouts
  const MAX_HEADLINE_CHARS = templateId ? 50 : 65;

  const textRequests: object[] = [];
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const placeholders = placeholderIds[i];
    if (!placeholders) continue;

    const rawHeadline = (slide.headline ?? "").trim();
    const headline =
      rawHeadline.length > MAX_HEADLINE_CHARS
        ? `${rawHeadline.slice(0, MAX_HEADLINE_CHARS - 1).trimEnd()}…`
        : rawHeadline;
    const bullets = slide.bullets ?? [];
    // Treat only explicit "title" or "closing" slides as title-only; all others
    // get body text when bullets are present so layouts don't alternate oddly.
    const isTitleOnly = slide.type === "title" || slide.type === "closing";
    const bodyText =
      !isTitleOnly && bullets.length
        ? bullets
            .map((b) => (b && b.trim() ? `• ${b.trim()}` : ""))
            .filter(Boolean)
            .join("\n")
        : "";

    const speakerNotes = (slide.speakerNotes ?? "").trim();
    const imageQuery = (slide.imageQuery ?? "").trim();

    // Insert headline into the main title placeholder; use a moderate font size so titles don't overflow
    if (headline && placeholders.titleId) {
      textRequests.push(
        {
          insertText: { objectId: placeholders.titleId, insertionIndex: 0, text: headline },
        },
        {
          updateTextStyle: {
            objectId: placeholders.titleId,
            textRange: { type: "ALL" },
            style: { fontSize: { magnitude: 24, unit: "PT" } },
            fields: "fontSize",
          },
        }
      );
    }

    // Body text: insert bullets into the main body placeholder when it is distinct from title.
    // Append suggested image on the slide when present (so the slide shows what image to add).
    const bodyWithImage =
      bodyText && imageQuery
        ? `${bodyText}\n\nSuggested image: ${imageQuery}`
        : bodyText || (imageQuery ? `Suggested image: ${imageQuery}` : "");
    if (bodyWithImage && placeholders.bodyId && placeholders.bodyId !== placeholders.titleId) {
      textRequests.push(
        {
          insertText: { objectId: placeholders.bodyId, insertionIndex: 0, text: bodyWithImage },
        },
        {
          updateTextStyle: {
            objectId: placeholders.bodyId,
            textRange: { type: "ALL" },
            style: { fontSize: { magnitude: 14, unit: "PT" } },
            fields: "fontSize",
          },
        }
      );

      // If body box would overlap the title, move it down so content doesn't overlap
      const marginEmu = 8 * EMU_PER_PT; // 8pt gap
      const bodyData = placeholders.bodyTransformSize;
      const titleBottom = placeholders.titleBottomEmu;
      if (bodyData && titleBottom != null) {
        const bodyY = bodyData.transform.unit === "PT"
          ? bodyData.transform.translateY * EMU_PER_PT
          : bodyData.transform.translateY;
        if (bodyY < titleBottom + marginEmu) {
          const newY = titleBottom + marginEmu;
          const newTranslateY = bodyData.transform.unit === "PT" ? newY / EMU_PER_PT : newY;
          textRequests.push({
            updatePageElementTransform: {
              objectId: placeholders.bodyId,
              applyMode: "ABSOLUTE",
              transform: {
                scaleX: bodyData.transform.scaleX,
                scaleY: bodyData.transform.scaleY,
                translateX: bodyData.transform.translateX,
                translateY: newTranslateY,
                shearX: bodyData.transform.shearX,
                shearY: bodyData.transform.shearY,
                unit: bodyData.transform.unit,
              },
            },
          });
        }
      }
    }

    // Speaker notes: only the actual speaker notes (no headline, outline, or suggested image)
    if (placeholders.notesObjectId && speakerNotes) {
      textRequests.push({
        insertText: {
          objectId: placeholders.notesObjectId,
          insertionIndex: 0,
          text: speakerNotes,
        },
      });
    }
  }

  if (textRequests.length > 0) {
    console.log("[googleSlides] Sending", textRequests.length, "insertText requests");
    try {
      await slidesApi.presentations.batchUpdate({
        presentationId,
        requestBody: { requests: textRequests },
      });
    } catch (batchErr: unknown) {
      const err = batchErr as { message?: string; response?: { data?: unknown } };
      console.error("[googleSlides] batchUpdate insertText failed:", err.message);
      if (err.response?.data) console.error("[googleSlides] API response:", JSON.stringify(err.response.data, null, 2));
      throw batchErr;
    }
  } else {
    console.warn("[googleSlides] No insertText requests (no placeholders matched or no content)");
  }

  return {
    id: presentationId,
    url: `https://docs.google.com/presentation/d/${presentationId}`,
  };
}

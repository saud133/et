import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type BrochureLayoutTemplateId =
  | "default"
  | "public_prosecution_static"
  | "public_prosecution_gradient";

const ASSETS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../assets/brochure-templates",
);

const TEMPLATE_FILES: Partial<Record<BrochureLayoutTemplateId, string>> = {
  public_prosecution_static: "public-prosecution-static.png",
  public_prosecution_gradient: "public-prosecution-gradient.png",
};

export type ResolvedBrochureLayout = {
  requestedId: BrochureLayoutTemplateId;
  effectiveId: BrochureLayoutTemplateId;
  backgroundDataUrl: string | null;
  assetFound: boolean;
};

export function normalizeTemplateId(raw?: string | null): BrochureLayoutTemplateId {
  if (
    raw === "public_prosecution_static" ||
    raw === "public_prosecution_gradient" ||
    raw === "default"
  ) {
    return raw;
  }
  return "default";
}

/** يحمّل PNG كـ data URL أو يعود لـ default مع تحذير. */
export function resolveBrochureLayoutTemplate(
  templateId?: string | null,
): ResolvedBrochureLayout {
  const requestedId = normalizeTemplateId(templateId);
  console.info("[brochure] selected templateId", requestedId);

  if (requestedId === "default") {
    return {
      requestedId,
      effectiveId: "default",
      backgroundDataUrl: null,
      assetFound: true,
    };
  }

  const fileName = TEMPLATE_FILES[requestedId];
  if (!fileName) {
    console.warn("[brochure] template fallback used (unknown id)", requestedId);
    return {
      requestedId,
      effectiveId: "default",
      backgroundDataUrl: null,
      assetFound: false,
    };
  }

  const filePath = path.join(ASSETS_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    console.warn("[brochure] template asset missing, template fallback used", filePath);
    return {
      requestedId,
      effectiveId: "default",
      backgroundDataUrl: null,
      assetFound: false,
    };
  }

  try {
    const base64 = fs.readFileSync(filePath).toString("base64");
    console.info("[brochure] template asset found", { templateId: requestedId, filePath });
    return {
      requestedId,
      effectiveId: requestedId,
      backgroundDataUrl: `data:image/png;base64,${base64}`,
      assetFound: true,
    };
  } catch (e) {
    console.warn(
      "[brochure] template asset read failed, template fallback used",
      e instanceof Error ? e.message : e,
    );
    return {
      requestedId,
      effectiveId: "default",
      backgroundDataUrl: null,
      assetFound: false,
    };
  }
}

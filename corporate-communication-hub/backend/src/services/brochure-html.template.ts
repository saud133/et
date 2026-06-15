import type { BrochureContent } from "./brochure-content.parser.js";
import type { BrochureLayoutTemplateId } from "./brochure-template-assets.js";
import { themeColors, type BrochureTheme } from "./brochure-ai.service.js";
import type { BrochureLayoutOptions } from "./brochure-layout-options.js";
import { buildPublicProsecutionStaticHtmlDocument } from "./brochure-html-pp-static.js";

export type { BrochureLayoutOptions };

export type BuildBrochureHtmlInput = {
  content: BrochureContent;
  theme: BrochureTheme;
  title: string;
  organizationName?: string;
  templateId?: BrochureLayoutTemplateId;
  backgroundDataUrl?: string | null;
  layoutOptions?: BrochureLayoutOptions;
};

export function buildBrochureHtml(input: BuildBrochureHtmlInput): string {
  const templateId = input.templateId ?? "default";
  const bg = input.backgroundDataUrl;

  if (templateId === "public_prosecution_static" && bg) {
    return buildPublicProsecutionStaticHtml(input, bg);
  }
  if (templateId === "public_prosecution_gradient" && bg) {
    return buildPublicProsecutionGradientHtml(input, bg);
  }
  return buildDefaultBrochureHtml(input);
}

function buildPublicProsecutionStaticHtml(input: BuildBrochureHtmlInput, bg: string): string {
  return buildPublicProsecutionStaticHtmlDocument(
    { title: input.title, content: input.content, layoutOptions: input.layoutOptions },
    bg,
    (title, inner) => wrapHtmlDocument(title, inner),
    { escapeHtml, fitText },
  );
}

function buildPublicProsecutionGradientHtml(input: BuildBrochureHtmlInput, bg: string): string {
  const c = input.content;
  const headline = fitText(c.headline, 100);
  const marketing = fitText(c.marketingText, 750);
  const closing = fitText(c.closing, 180);
  const bullets = (Array.isArray(c.bulletPoints) ? c.bulletPoints : [])
    .slice(0, 5)
    .map((b) => fitText(String(b), 140));
  const bulletHtml = bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("");

  return wrapHtmlDocument(
    input.title,
    `
    <style>
      .page-pp-gradient {
        min-height: 273mm;
        background: url('${bg}') no-repeat center top;
        background-size: cover;
        position: relative;
        display: flex;
        flex-direction: column;
      }
      .white-zone {
        flex: 1;
        margin: 195px 52px 125px 52px;
        padding: 20px 28px 24px;
        max-height: calc(273mm - 195px - 125px);
        overflow: hidden;
      }
      .headline-teal {
        font-size: 22px;
        font-weight: 700;
        color: #0d9488;
        line-height: 1.4;
        margin-bottom: 12px;
      }
      .marketing {
        font-size: 12px;
        color: #1e293b;
        line-height: 1.8;
        text-align: justify;
        white-space: pre-wrap;
        margin-bottom: 10px;
      }
      .bullets {
        list-style: none;
        padding: 0;
        margin: 0 0 10px;
      }
      .bullets li {
        position: relative;
        padding-right: 16px;
        margin-bottom: 6px;
        font-size: 11px;
        line-height: 1.6;
        color: #334155;
      }
      .bullets li::before {
        content: "•";
        position: absolute;
        right: 0;
        color: #0d9488;
        font-weight: bold;
      }
      .closing {
        font-size: 11px;
        font-weight: 600;
        color: #115e59;
        margin-top: 6px;
      }
    </style>
    <div class="page-pp-gradient">
      <main class="white-zone">
        <h1 class="headline-teal">${escapeHtml(headline)}</h1>
        <div class="marketing">${escapeHtml(marketing)}</div>
        <ul class="bullets">${bulletHtml}</ul>
        ${closing ? `<p class="closing">${escapeHtml(closing)}</p>` : ""}
      </main>
    </div>`,
  );
}

function buildDefaultBrochureHtml(input: BuildBrochureHtmlInput): string {
  const { primary, secondary } = themeColors(input.theme);
  const bulletList = Array.isArray(input.content.bulletPoints) ? input.content.bulletPoints : [];
  const bullets = bulletList
    .filter((b) => String(b).trim().length > 0)
    .map((b) => `<li>${escapeHtml(String(b))}</li>`)
    .join("");

  const closingBlock = input.content.closing?.trim()
    ? `<p class="closing">${escapeHtml(input.content.closing)}</p>`
    : "";

  const themeClass =
    input.theme === "modern" ? "theme-modern" : input.theme === "formal" ? "theme-formal" : "theme-corporate";

  return wrapHtmlDocument(
    input.title,
    `
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        font-family: 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif;
        direction: rtl;
        text-align: right;
        color: #1e293b;
        background: #fff;
        line-height: 1.8;
      }
      .page {
        width: 100%;
        max-width: 210mm;
        min-height: 273mm;
        margin: 0 auto;
        position: relative;
        display: flex;
        flex-direction: column;
      }
      .header {
        background: linear-gradient(135deg, ${primary} 0%, ${secondary} 100%);
        color: #fff;
        padding: 40px 36px 32px;
        border-radius: 0 0 12px 12px;
      }
      .header .org {
        font-size: 12px;
        font-weight: 500;
        opacity: 0.92;
        margin-bottom: 12px;
      }
      .header h1 {
        font-size: 26px;
        font-weight: 700;
        line-height: 1.45;
        margin: 0;
      }
      .body {
        flex: 1;
        padding: 32px 36px 64px;
      }
      .section-label {
        font-size: 11px;
        font-weight: 600;
        color: ${secondary};
        margin-bottom: 8px;
      }
      .marketing {
        font-size: 15px;
        color: #334155;
        text-align: justify;
        white-space: pre-wrap;
        margin-bottom: 8px;
        line-height: 1.9;
      }
      .divider {
        border: none;
        height: 3px;
        background: linear-gradient(to left, ${primary}, ${secondary});
        margin: 28px 0 24px;
        border-radius: 2px;
      }
      .bullets-title {
        font-size: 14px;
        font-weight: 700;
        color: ${primary};
        margin-bottom: 14px;
      }
      .bullets {
        list-style: none;
        padding: 0;
        margin: 0 0 28px;
      }
      .bullets li {
        position: relative;
        padding-right: 22px;
        margin-bottom: 12px;
        font-size: 14px;
        line-height: 1.7;
      }
      .bullets li::before {
        content: "";
        position: absolute;
        right: 0;
        top: 0.55em;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: ${secondary};
      }
      .closing {
        margin-top: 8px;
        padding: 18px 20px;
        background: #f8fafc;
        border-right: 4px solid ${primary};
        font-size: 14px;
        font-weight: 600;
        color: ${primary};
        line-height: 1.75;
        border-radius: 4px 0 0 4px;
      }
      .footer {
        margin-top: auto;
        padding: 14px 36px;
        background: ${primary};
        color: #fff;
        text-align: center;
        font-size: 11px;
      }
    </style>
    <body class="${themeClass}">
      <div class="page">
        <header class="header">
          <div class="org">${escapeHtml(input.organizationName ?? "مركز الاتصال المؤسسي")}</div>
          <h1>${escapeHtml(input.content.headline)}</h1>
        </header>
        <main class="body">
          <p class="section-label">نبذة</p>
          <div class="marketing">${escapeHtml(input.content.marketingText)}</div>
          <hr class="divider" />
          <p class="bullets-title">أبرز المزايا</p>
          <ul class="bullets">${bullets}</ul>
          ${closingBlock}
        </main>
        <footer class="footer">بروشور رسمي — ${escapeHtml(new Date().toLocaleDateString("ar-SA"))} — ${escapeHtml(input.title)}</footer>
      </div>
    </body>`,
    false,
  );
}

function wrapHtmlDocument(title: string, bodyInner: string, wrapBody = true): string {
  const inner = wrapBody ? `<body>${bodyInner}</body>` : bodyInner;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 0; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
    body {
      font-family: 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif;
      direction: rtl;
      text-align: right;
      margin: 0;
      padding: 0;
    }
  </style>
</head>
${inner}
</html>`;
}

function fitText(text: string, maxLen: number): string {
  const t = String(text ?? "").trim();
  if (t.length <= maxLen) return t;
  return `${t.slice(0, maxLen - 1)}…`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

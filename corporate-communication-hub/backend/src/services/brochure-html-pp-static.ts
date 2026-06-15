import type { BrochureContent } from "./brochure-content.parser.js";
import {
  resolveLayoutOptions,
  type BrochureLayoutOptions,
} from "./brochure-layout-options.js";

export function buildPublicProsecutionStaticHtmlDocument(
  input: {
    title: string;
    content: BrochureContent;
    layoutOptions?: BrochureLayoutOptions;
  },
  bg: string,
  wrapHtmlDocument: (title: string, bodyInner: string) => string,
  helpers: {
    escapeHtml: (text: string) => string;
    fitText: (text: string, maxLen: number) => string;
  },
): string {
  const { escapeHtml, fitText } = helpers;
  const c = input.content;
  const opts = resolveLayoutOptions(input.layoutOptions);
  const headline = fitText(c.headline, 100);
  const marketing = fitText(c.marketingText, 1200);
  const closing = fitText(c.closing, 220);
  const bullets = (Array.isArray(c.bulletPoints) ? c.bulletPoints : [])
    .slice(0, 6)
    .map((b) => fitText(String(b), 140));
  const bulletHtml = bullets.length
    ? `<ul class="bullets">${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
    : "";

  const density = pickContentDensity(marketing, bullets);
  const subtitleBlock = opts.subtitle
    ? `<p class="poster-subtitle">${escapeHtml(fitText(opts.subtitle, 120))}</p>`
    : "";

  const imageBlock =
    opts.imageUrl && /^https?:\/\//i.test(opts.imageUrl)
      ? `<div class="poster-image"><img src="${escapeHtml(opts.imageUrl)}" alt="" /></div>`
      : "";

  const taglineBlock =
    closing && closing !== opts.footerText
      ? `<p class="footer-tagline">${escapeHtml(closing)}</p>`
      : "";

  return wrapHtmlDocument(
    input.title,
    `
    <style>
      .page-pp-static {
        position: relative;
        width: 210mm;
        height: 297mm;
        margin: 0 auto;
        overflow: hidden;
        background: url('${bg}') no-repeat center center;
        background-size: cover;
      }
      .logo-safe-zone {
        position: absolute;
        top: 0;
        right: 0;
        width: 210px;
        height: 170px;
        z-index: 2;
        pointer-events: none;
      }
      .title-stage {
        position: absolute;
        top: 178px;
        left: 28px;
        right: 218px;
        z-index: 3;
        text-align: center;
      }
      .poster-title {
        margin: 0 auto;
        max-width: 92%;
        font-size: 34px;
        font-weight: 800;
        line-height: 1.35;
        color: #0d9488;
        text-shadow: 0 1px 0 rgba(255,255,255,0.85);
      }
      .poster-subtitle {
        margin: 10px auto 0;
        max-width: 85%;
        font-size: 15px;
        font-weight: 600;
        color: #115e59;
        line-height: 1.5;
      }
      .safe-content {
        position: absolute;
        top: 300px;
        left: 36px;
        right: 228px;
        bottom: 148px;
        z-index: 3;
        overflow: hidden;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .safe-content.density-md .marketing { font-size: 11.5px; line-height: 1.75; }
      .safe-content.density-md .bullets li { font-size: 10.5px; }
      .safe-content.density-lg .marketing { font-size: 10px; line-height: 1.65; }
      .safe-content.density-lg .bullets li { font-size: 9.5px; margin-bottom: 5px; }
      .safe-content.density-lg .poster-image { max-height: 72px; }
      .marketing {
        font-size: 13px;
        color: #1e293b;
        line-height: 1.85;
        text-align: justify;
        white-space: pre-wrap;
        flex-shrink: 1;
        overflow: hidden;
      }
      .bullets {
        list-style: none;
        padding: 0;
        margin: 0;
        flex-shrink: 1;
        overflow: hidden;
      }
      .bullets li {
        position: relative;
        padding-right: 16px;
        margin-bottom: 7px;
        font-size: 12px;
        line-height: 1.6;
        color: #334155;
      }
      .bullets li::before {
        content: "";
        position: absolute;
        right: 0;
        top: 0.55em;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #14b8a6;
      }
      .poster-image {
        flex-shrink: 0;
        max-height: 96px;
        border-radius: 8px;
        overflow: hidden;
        border: 2px solid rgba(13, 148, 136, 0.25);
      }
      .poster-image img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .pp-footer-wrap {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 4;
      }
      .footer-beige-bar {
        height: 10px;
        background: linear-gradient(90deg, #d4a84b 0%, #e8c878 50%, #c9a227 100%);
      }
      .footer-teal {
        position: relative;
        min-height: 52px;
        background: linear-gradient(180deg, #0d9488 0%, #0f766e 55%, #115e59 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 10px 24px 10px 120px;
      }
      .footer-datetime-slant {
        position: absolute;
        left: 0;
        bottom: 0;
        min-width: 118px;
        padding: 12px 18px 14px 14px;
        background: linear-gradient(135deg, #14b8a6 0%, #0d9488 100%);
        color: #fff;
        transform: skewX(-12deg);
        transform-origin: bottom left;
        box-shadow: 2px 0 8px rgba(0,0,0,0.12);
      }
      .footer-datetime-slant .inner {
        transform: skewX(12deg);
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 11px;
        font-weight: 600;
        line-height: 1.35;
        text-align: center;
      }
      .footer-datetime-slant .time {
        font-size: 10px;
        font-weight: 500;
        opacity: 0.95;
      }
      .footer-org {
        margin: 0;
        font-size: 12px;
        font-weight: 700;
        color: #fff;
        text-align: center;
        line-height: 1.5;
      }
      .footer-tagline {
        margin: 0;
        padding: 6px 20px 10px;
        font-size: 10px;
        font-weight: 600;
        color: #115e59;
        text-align: center;
        background: rgba(255,255,255,0.92);
      }
    </style>
    <div class="page-pp-static">
      <div class="logo-safe-zone" aria-hidden="true"></div>
      <header class="title-stage">
        <h1 class="poster-title">${escapeHtml(headline)}</h1>
        ${subtitleBlock}
      </header>
      <main class="safe-content density-${density}">
        <div class="marketing">${escapeHtml(marketing)}</div>
        ${bulletHtml}
        ${imageBlock}
      </main>
      <footer class="pp-footer-wrap">
        <div class="footer-beige-bar"></div>
        <div class="footer-teal">
          <div class="footer-datetime-slant">
            <div class="inner">
              <span class="date">${escapeHtml(opts.eventDate!)}</span>
              <span class="time">${escapeHtml(opts.eventTime!)}</span>
            </div>
          </div>
          <p class="footer-org">${escapeHtml(fitText(opts.footerText!, 200))}</p>
        </div>
        ${taglineBlock}
      </footer>
    </div>`,
  );
}

function pickContentDensity(marketing: string, bullets: string[]): "sm" | "md" | "lg" {
  const len = marketing.length + bullets.reduce((n, b) => n + b.length, 0);
  if (len > 1100) return "lg";
  if (len > 550) return "md";
  return "sm";
}


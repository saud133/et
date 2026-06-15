/**
 * رصد ويب مستقل — fetch → cheerio → puppeteer (عند الحاجة فقط).
 * لا يعدّل ai.service أو ollama.client.
 */
import * as cheerio from "cheerio";

const FETCH_TIMEOUT_MS = 15_000;
const MIN_TEXT_LENGTH = 200;
const USER_AGENT =
  "Mozilla/5.0 (compatible; CCH-EmployeeOffersBot/1.0; +internal-corporate-hub)";

export type WebPageFetchResult = {
  ok: boolean;
  text: string;
  method: "fetch" | "puppeteer" | "none";
  error?: string;
  statusCode?: number;
};

export async function fetchWebPageText(url: string): Promise<WebPageFetchResult> {
  const normalized = normalizeUrl(url);
  if (!normalized) {
    return { ok: false, text: "", method: "none", error: "رابط غير صالح" };
  }

  let lastError = "فشل الجلب";

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      console.info("[webscan] retry fetch", { url: normalized, attempt });
      await sleep(800);
    }

    const fetchResult = await tryFetchHtml(normalized);
    if (fetchResult.html) {
      const text = htmlToPlainText(fetchResult.html);
      if (text.length >= MIN_TEXT_LENGTH) {
        console.info("[webscan] fetch+cheerio ok", { url: normalized, length: text.length });
        return {
          ok: true,
          text,
          method: "fetch",
          statusCode: fetchResult.statusCode,
        };
      }
      lastError = `نص قصير بعد cheerio (${text.length} حرف)`;
    } else {
      lastError = fetchResult.error ?? lastError;
    }
  }

  try {
    const puppeteerText = await tryPuppeteerText(normalized);
    if (puppeteerText.length >= MIN_TEXT_LENGTH) {
      console.info("[webscan] puppeteer ok", { url: normalized, length: puppeteerText.length });
      return { ok: true, text: puppeteerText, method: "puppeteer" };
    }
    lastError = `puppeteer: نص قصير (${puppeteerText.length})`;
  } catch (e) {
    lastError = e instanceof Error ? e.message : "فشل puppeteer";
    console.warn("[webscan] puppeteer failed:", lastError);
  }

  return { ok: false, text: "", method: "none", error: lastError };
}

function normalizeUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (!["http:", "https:"].includes(u.protocol)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

async function tryFetchHtml(url: string): Promise<{
  html?: string;
  statusCode?: number;
  error?: string;
}> {
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "ar,en;q=0.8",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      redirect: "follow",
    });
    if (!res.ok) {
      return { error: `HTTP ${res.status}`, statusCode: res.status };
    }
    const html = await res.text();
    return { html, statusCode: res.status };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch failed";
    return { error: msg };
  }
}

function htmlToPlainText(html: string): string {
  try {
    // dynamic import — cheerio ESM
    return stripWithCheerio(html);
  } catch (e) {
    console.warn("[webscan] cheerio failed:", e instanceof Error ? e.message : e);
    return stripHtmlBasic(html);
  }
}

function stripWithCheerio(html: string): string {
  const $ = cheerio.load(html);
  $("script, style, noscript, iframe, svg").remove();
  const text = $("body").text() || $.root().text();
  return collapseWhitespace(text);
}

function stripHtmlBasic(html: string): string {
  return collapseWhitespace(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  );
}

async function tryPuppeteerText(url: string): Promise<string> {
  const puppeteer = await import("puppeteer");
  const browser = await puppeteer.default.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(USER_AGENT);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: FETCH_TIMEOUT_MS });
    const text = await page.evaluate(() => document.body?.innerText ?? "");
    return collapseWhitespace(text);
  } finally {
    await browser.close().catch(() => undefined);
  }
}

function collapseWhitespace(text: string): string {
  return text
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 50_000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

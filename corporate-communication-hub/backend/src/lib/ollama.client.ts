import { getEnv } from "../config/env.js";

const BROCHURE_SYSTEM =
  "أنت كاتب محتوى اتصال مؤسسي محترف. أجب بالعربية الفصحى الرسمية فقط، بأسلوب مناسب للمطبوعات الحكومية والمؤسسية.";

export const OLLAMA_TIMEOUT_AI_MS = 90_000;
export const OLLAMA_TIMEOUT_BROCHURE_MS = 60_000;
export const OLLAMA_MAX_RETRIES = 1;

export async function isOllamaAvailable(): Promise<boolean> {
  const env = getEnv();
  try {
    const res = await fetch(`${env.OLLAMA_BASE_URL.replace(/\/$/, "")}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export type OllamaGenerateResult =
  | { ok: true; text: string }
  | { ok: false; error: string };

/** استدعاء Ollama — لا يرمي استثناء؛ يُرجع ok:false عند الفشل. */
export async function callOllamaGenerateSafe(
  prompt: string,
  options?: { system?: string; timeoutMs?: number; label?: string },
): Promise<OllamaGenerateResult> {
  const label = options?.label ?? "ollama";
  try {
    const env = getEnv();
    const url = `${env.OLLAMA_BASE_URL.replace(/\/$/, "")}/api/generate`;
    const system = options?.system ?? BROCHURE_SYSTEM;
    const fullPrompt = `${system}\n\n${prompt ?? ""}`;
    const timeoutMs = options?.timeoutMs ?? OLLAMA_TIMEOUT_AI_MS;

    console.info(`[${label}] ollama request started`, { model: env.OLLAMA_MODEL, timeoutMs });

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        prompt: fullPrompt,
        stream: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const text = await res.text();
      const err = `Ollama HTTP ${res.status}: ${text.slice(0, 200)}`;
      console.warn(`[${label}] ollama error:`, err);
      return { ok: false, error: err };
    }

    const json = (await res.json()) as { response?: string; error?: string };
    if (json.error) {
      console.warn(`[${label}] ollama error:`, json.error);
      return { ok: false, error: json.error };
    }
    const output = typeof json.response === "string" ? json.response.trim() : "";
    if (!output) {
      return { ok: false, error: "استجابة Ollama فارغة" };
    }
    console.info(`[${label}] ollama success`, { length: output.length });
    return { ok: true, text: output };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "خطأ غير معروف في Ollama";
    const isTimeout = /timeout|aborted|abort/i.test(msg);
    console.warn(`[${label}] ollama ${isTimeout ? "timeout" : "failure"}:`, msg);
    return { ok: false, error: msg };
  }
}

/** إعادة محاولة بسيطة عند فشل Ollama. */
export async function callOllamaGenerateSafeWithRetry(
  prompt: string,
  options?: {
    system?: string;
    timeoutMs?: number;
    retries?: number;
    label?: string;
  },
): Promise<OllamaGenerateResult> {
  const retries = options?.retries ?? OLLAMA_MAX_RETRIES;
  let last: OllamaGenerateResult = { ok: false, error: "لم تُجرَ محاولة" };

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      console.info(`[${options?.label ?? "ollama"}] retry attempt`, attempt);
    }
    last = await callOllamaGenerateSafe(prompt, options);
    if (last.ok) return last;
  }
  return last;
}

/** استدعاء Ollama — قد يرمي عند الفشل (للتوافق مع كود قديم). */
export async function callOllamaGenerate(
  prompt: string,
  options?: { system?: string; timeoutMs?: number },
): Promise<string> {
  const result = await callOllamaGenerateSafe(prompt, options);
  if (!result.ok) throw new Error(result.error);
  return result.text;
}

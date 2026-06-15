import { clearCsrfToken, getCsrfToken, setCsrfToken } from "./csrf";

/** مهلة افتراضية لطلبات AI والبروشورات (تجاوز بروكسي Next القصير). */
export const LONG_REQUEST_TIMEOUT_MS = 180_000;

export type ApiFetchOptions = RequestInit & { timeoutMs?: number };

export function getApiBase(): string | null {
  const base = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "");
  return base || null;
}

/** يحل مسار الوسائط عند الاتصال المباشر بالـ API. */
export function resolveMediaUrl(path: string): string {
  if (!path) return path;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = getApiBase();
  if (!base) return path;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

function resolveApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const base = getApiBase();
  if (base) return `${base}${path.startsWith("/") ? path : `/${path}`}`;
  return path;
}

async function fetchNewCsrf(): Promise<string> {
  const res = await fetch(resolveApiUrl("/api/v1/csrf"), { credentials: "include" });
  if (!res.ok) throw new Error("تعذر جلب رمز الحماية");
  const data = (await res.json()) as { csrfToken: string };
  setCsrfToken(data.csrfToken);
  return data.csrfToken;
}

function mergeAbortSignals(signals: AbortSignal[]): AbortSignal {
  if (signals.length === 1) return signals[0]!;
  const controller = new AbortController();
  for (const signal of signals) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      return controller.signal;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
}

export async function apiFetch(path: string, init: ApiFetchOptions = {}): Promise<Response> {
  const { timeoutMs, ...fetchInit } = init;
  const url = resolveApiUrl(path);
  const method = (fetchInit.method ?? "GET").toUpperCase();
  const headers = new Headers(fetchInit.headers);

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    let token = getCsrfToken();
    if (!token) {
      token = await fetchNewCsrf();
    }
    headers.set("X-CSRF-Token", token);
  }

  if (!headers.has("Content-Type") && fetchInit.body && !(fetchInit.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const signals: AbortSignal[] = [];
  if (timeoutMs && timeoutMs > 0) {
    signals.push(AbortSignal.timeout(timeoutMs));
  }
  if (fetchInit.signal) {
    signals.push(fetchInit.signal);
  }
  const signal = signals.length ? mergeAbortSignals(signals) : undefined;

  let res = await fetch(url, {
    ...fetchInit,
    credentials: "include",
    headers,
    signal,
  });

  if (res.status === 403 && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    const fresh = await fetchNewCsrf();
    headers.set("X-CSRF-Token", fresh);
    res = await fetch(url, {
      ...fetchInit,
      credentials: "include",
      headers,
      signal,
    });
  }

  return res;
}

export async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return { error: text } as T;
  }
}

export function onLogoutCleanup(): void {
  clearCsrfToken();
}

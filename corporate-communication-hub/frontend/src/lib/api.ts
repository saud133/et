import { clearCsrfToken, getCsrfToken, setCsrfToken } from "./csrf";

async function fetchNewCsrf(): Promise<string> {
  const res = await fetch("/api/v1/csrf", { credentials: "include" });
  if (!res.ok) throw new Error("تعذر جلب رمز الحماية");
  const data = (await res.json()) as { csrfToken: string };
  setCsrfToken(data.csrfToken);
  return data.csrfToken;
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    let token = getCsrfToken();
    if (!token) {
      token = await fetchNewCsrf();
    }
    headers.set("X-CSRF-Token", token);
  }

  if (!headers.has("Content-Type") && init.body && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let res = await fetch(path, {
    ...init,
    credentials: "include",
    headers,
  });

  if (res.status === 403 && !["GET", "HEAD", "OPTIONS"].includes(method)) {
    const fresh = await fetchNewCsrf();
    headers.set("X-CSRF-Token", fresh);
    res = await fetch(path, {
      ...init,
      credentials: "include",
      headers,
    });
  }

  return res;
}

export async function parseJson<T>(res: Response): Promise<T> {
  const text = await res.text();
  if (!text) return {} as T;
  return JSON.parse(text) as T;
}

export function onLogoutCleanup(): void {
  clearCsrfToken();
}

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";
const KEY = "hc_token";

export const tokenStore = {
  get: () => sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY),
  set: (t: string, remember: boolean) => { tokenStore.clear(); (remember ? localStorage : sessionStorage).setItem(KEY, t); },
  clear: () => { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type Opts = { method?: string; body?: unknown; auth?: boolean; query?: Record<string, string | number | boolean | undefined | null> };

function qs(query?: Opts["query"]) {
  if (!query) return "";
  const p = new URLSearchParams();
  Object.entries(query).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : "";
}

async function raw(path: string, o: Opts = {}): Promise<Response> {
  const headers: Record<string, string> = {};
  if (o.body !== undefined) headers["Content-Type"] = "application/json";
  const t = tokenStore.get();
  if (t && o.auth !== false) headers.Authorization = `Bearer ${t}`;
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs(o.query)}`, { method: o.method ?? "GET", headers, body: o.body !== undefined ? JSON.stringify(o.body) : undefined });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your internet connection and try again.");
  }
  if (res.status === 401 && o.auth !== false && !path.startsWith("/api/auth/login")) {
    tokenStore.clear();
    window.dispatchEvent(new Event("hc:unauthorized"));
  }
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try { const j = await res.json(); if (j?.detail) msg = typeof j.detail === "string" ? j.detail : JSON.stringify(j.detail); } catch { /* ignore */ }
    throw new ApiError(res.status, msg);
  }
  return res;
}

export async function api<T = any>(path: string, o: Opts = {}): Promise<T> {
  const res = await raw(path, o);
  return (await res.json()) as T;
}

export async function download(path: string, filename: string, query?: Opts["query"]) {
  const res = await raw(path, { query });
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Open a PDF (invoice/receipt) in a new tab; the Authorization header is sent via fetch so no token goes in the URL. */
export async function openPdf(path: string) {
  const win = window.open("", "_blank");
  try {
    const res = await raw(path);
    const url = URL.createObjectURL(await res.blob());
    if (win) win.location.href = url; else window.location.href = url;
  } catch (e) { win?.close(); throw e; }
}

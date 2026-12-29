"use client";
// The Command Center's pages are static files; each one asks server/command.mjs for its numbers (/api/command/<screen>)
// with the person's own game cookie, so the game decides who is signed in and who is staff.
import { useEffect, useState } from "react";

export type Got<T> = { status: number; body: T | null; loading: boolean };

export async function staffFetch<T = any>(path: string): Promise<{ status: number; body: T | null }> {
  try {
    const r = await fetch(`/api/command/${path}`, { credentials: "same-origin", cache: "no-store" });
    let body: T | null = null; try { body = (await r.json()) as T; } catch {}
    return { status: r.status, body: r.status === 200 ? body : null };
  } catch { return { status: 503, body: null }; }
}

/** One screen's data; refreshes every minute while the page is open. */
export function useScreen<T = any>(path: string, every = 60_000): Got<T> {
  const [got, set] = useState<Got<T>>({ status: 0, body: null, loading: true });
  useEffect(() => {
    let live = true;
    const load = () => staffFetch<T>(path).then((r) => { if (live) set({ ...r, loading: false }); });
    load(); const t = setInterval(load, every);
    return () => { live = false; clearInterval(t); };
  }, [path, every]);
  return got;
}

export const fmt = (n: number | null | undefined) => (n === null || n === undefined ? "–" : Number(n).toLocaleString("en-US"));
export const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
export const pctOf = (p: number | null | undefined) => (p === null || p === undefined ? "–" : `${p}%`);
export function ago(ms: number | null | undefined, now = Date.now()) {
  if (!ms) return "never";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 90) return "just now";
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 172800) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} days ago`;
}
export const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const money = (cents: number, cur = "usd") => (cents / 100).toLocaleString("en-US", { style: "currency", currency: cur.toUpperCase() });

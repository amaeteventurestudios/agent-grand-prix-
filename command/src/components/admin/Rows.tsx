"use client";
// Palasora's DataTable configured from the server with plain column specs (a server page can't pass cell functions).
import { DataTable, type Column, type Filter } from "./DataTable";
import { Ago, Pill } from "./ui";

export type ColSpec = { key: string; header: string; as?: "text" | "num" | "ago" | "day" | "pill" | "sub" | "pct"; sub?: string; tone?: Record<string, "good" | "warn" | "bad" | "neutral">; sort?: boolean };
type Row = Record<string, unknown>;

const num = (v: unknown) => (v === null || v === undefined || v === "" ? "–" : Number(v).toLocaleString("en-US"));

export function Rows({ rows, cols, caption, searchKeys, filter, empty, rowKey = "id", initialSort, pageSize = 25 }: { rows: Row[]; cols: ColSpec[]; caption: string; searchKeys?: string[];
  filter?: { key: string; label: string; options: { value: string; label: string }[] }; empty?: string; rowKey?: string; initialSort?: { key: string; dir: "asc" | "desc" }; pageSize?: 25 | 50 | 100 }) {
  const columns: Column<Row>[] = cols.map((c) => ({
    key: c.key, header: c.header, align: c.as === "num" || c.as === "pct" ? "end" : "start",
    sort: c.sort === false ? undefined : (r) => { const v = r[c.key]; return typeof v === "number" ? v : String(v ?? "").toLowerCase(); },
    cell: (r) => {
      const v = r[c.key];
      switch (c.as) {
        case "num": return num(v);
        case "pct": return v === null || v === undefined ? "–" : `${v}%`;
                case "ago": return <Ago v={v as number | null} />;
        case "day": return v ? <span className="whitespace-nowrap">{new Date(v as number).toISOString().slice(0, 10)}</span> : "–";
        case "pill": return v ? <Pill tone={c.tone?.[String(v)] ?? "neutral"}>{String(v)}</Pill> : "";
        case "sub": return <span>{String(v ?? "–")}{c.sub && r[c.sub] ? <span className="block text-xs text-muted-foreground">{String(r[c.sub])}</span> : null}</span>;
        default: return v === null || v === undefined ? "" : String(v);
      }
    },
  }));
  const filters: Filter<Row>[] = filter ? [{ ...filter, get: (r) => String(r[filter.key] ?? "") }] : [];
  return <DataTable rows={rows} columns={columns} rowKey={(r) => String(r[rowKey] ?? JSON.stringify(r))} caption={caption} empty={empty} filters={filters} initialSort={initialSort} initialPageSize={pageSize}
    search={searchKeys ? (r) => searchKeys.map((k) => String(r[k] ?? "")).join(" ") : undefined} />;
}

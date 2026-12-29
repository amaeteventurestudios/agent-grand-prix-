"use client";
import { useState } from "react";
import { useScreen } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { Rows } from "@/components/admin/Rows";

export default function Staff() {
  const [bump, setBump] = useState(0);
  const { body: d, status, loading } = useScreen<any>(`staff?${bump}`);
  const [msg, setMsg] = useState<string | null>(null);
  if (loading) return <Loading title="Staff & access" />;
  if (!d) return <NotLoaded title="Staff & access" status={status} />;
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = await fetch("/api/command/staff", { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ id: f.get("id"), role: f.get("role") }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? "Saved." : j.error || "Couldn't save."); if (r.ok) setBump((b) => b + 1);
  }
  return (
    <AdminPage title="Staff & access" narrative="Owner: everything, and changes staff. Operator and viewer: see every screen. Staff sign in with their own Agent Grand Prix account.">
      <Rows rows={d.staff} caption="Staff" cols={[{ key: "name", header: "Name" }, { key: "role", header: "Role", as: "pill", tone: { owner: "good", operator: "warn", viewer: "neutral" } }, { key: "since", header: "Since", as: "day" }, { key: "id", header: "Account id" }]} />
      <form onSubmit={save} className="flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-end">
        <label className="flex-1 text-sm"><span className="field-label">Account id</span><input name="id" required className="input" placeholder="From the Players page" /></label>
        <label className="text-sm"><span className="field-label">Role</span><select name="role" className="input" defaultValue="viewer">{d.roles.map((r: string) => <option key={r}>{r}</option>)}<option value="none">remove</option></select></label>
        <button className="btn btn-primary" type="submit">Save</button>
      </form>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      <p className="text-xs text-muted-foreground">Only the owner can add or remove staff. Every change goes in the audit log.</p>
    </AdminPage>
  );
}

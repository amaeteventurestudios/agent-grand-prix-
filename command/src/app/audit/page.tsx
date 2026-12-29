"use client";
import { useScreen } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { Pill } from "@/components/admin/ui";
import { Rows } from "@/components/admin/Rows";

export default function Audit() {
  const { body: d, status, loading } = useScreen<any>("audit");
  if (loading) return <Loading title="Settings & audit" />;
  if (!d) return <NotLoaded title="Settings & audit" status={status} />;
  const s = d.settings;
  return (
    <AdminPage title="Settings & audit" narrative="Every staff change and the first time each person opens the Command Center each day, newest first. The Command Center reads; it never changes a race, a save or a pass.">
      <section className="flex flex-wrap gap-2">
        <Pill tone={s.ownerPassword ? "good" : "warn"}>Owner password {s.ownerPassword ? "set" : "missing"}</Pill>
        <Pill tone={s.presence ? "good" : "warn"}>Presence {s.presence ? "connected" : "not connected"}</Pill>
        <Pill tone={s.economy ? "good" : "neutral"}>Credits ledger {s.economy ? "connected" : "not connected"}</Pill>
      </section>
      <Rows rows={d.audit.map((x: any, i: number) => ({ ...x, id: `${x.at}-${i}` }))} caption="Audit log" searchKeys={["who", "what", "detail"]} empty="Nothing logged yet."
        cols={[{ key: "at", header: "When", as: "ago" }, { key: "who", header: "Account" }, { key: "what", header: "What" }, { key: "detail", header: "Detail" }]} />
    </AdminPage>
  );
}

"use client";
import { useScreen, fmt, ago } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard } from "@/components/admin/charts/Panels";
import { Rows } from "@/components/admin/Rows";

export default function Live() {
  const { body: d, status, loading } = useScreen<any>("live", 30_000);
  if (loading) return <Loading title="Live races" />;
  if (!d) return <NotLoaded title="Live races" status={status} />;
  if (!d.on) return <AdminPage title="Live races" narrative="The live racing service didn't answer."><span /></AdminPage>;
  const rows = d.past.map((x: any) => ({ ...x, auto: `${x.auto} of ${x.teams}` }));
  return (
    <AdminPage title="Live races" narrative={`A ten-team race starts every ${Math.round(d.every / 60000)} minutes. ${fmt(d.dayRaces)} races had teams in the last 24 hours, with ${d.avgTeams ?? "–"} teams on average.`}>
      <section className="kpi-grid">
        <MetricCard label="Races in 24 h" value={fmt(d.dayRaces)} definition="Live rooms that had at least one team, in the last 24 hours." source="live racing service" />
        <MetricCard label="Teams in 24 h" value={fmt(d.dayTeams)} definition="Seats taken across those races (one team can race many times)." source="live racing service" slot={2} />
        <MetricCard label="Average grid" value={d.avgTeams === null ? "–" : `${d.avgTeams} of ${d.seats}`} definition="Teams per race with anyone in it, out of ten seats." source="live racing service" slot={3} />
        <MetricCard label="Next race" value={new Date(d.next).toISOString().slice(11, 16) + " UTC"} definition="When the next live race's lights go out. Doors close 90 seconds before." source="live racing service" slot={4} />
      </section>
      <section className="rounded-xl border p-4"><h2 className="font-bold">Rooms open now</h2>
        {d.now.length === 0 ? <p className="text-sm text-muted-foreground">No rooms are open.</p> :
          <ul className="mt-2 divide-y text-sm">{d.now.map((r: any) => <li key={r.id} className="flex justify-between py-1.5"><span>{r.venue} · starts {new Date(r.startAt).toISOString().slice(11, 16)} UTC</span><span className="text-muted-foreground">{r.teams} teams · {r.watching} watching · {r.calls} calls</span></li>)}</ul>}
      </section>
      <Rows rows={rows} caption="Recent live races" searchKeys={["venue"]} initialSort={{ key: "startAt", dir: "desc" }} empty="No live races with teams since the service started."
        cols={[{ key: "startAt", header: "Started", as: "ago" }, { key: "venue", header: "Venue" }, { key: "teams", header: "Teams", as: "num" }, { key: "auto", header: "Run by their agent" }, { key: "calls", header: "Calls", as: "num" }]} />
      <p className="text-xs text-muted-foreground">Rooms are kept in memory, so this history starts when the live service last started ({ago(d.since)}).</p>
    </AdminPage>
  );
}

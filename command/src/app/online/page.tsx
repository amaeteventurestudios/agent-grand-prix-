"use client";
import { useScreen, fmt, ago } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";
import { RankedBars } from "@/components/admin/charts/Charts";

const SCREEN: Record<string, string> = { home: "Home and menus", race: "Racing", live: "Live race", quali: "Qualifying", academy: "Academy" };
export default function Online() {
  const { body: d, status, loading } = useScreen<any>("online", 15_000);
  if (loading) return <Loading title="Online now" />;
  if (!d) return <NotLoaded title="Online now" status={status} />;
  if (!d.on) return <AdminPage title="Online now" narrative="The game's presence isn't connected on this server (no SpacetimeDB login), so nobody can be shown online."><span /></AdminPage>;
  return (
    <AdminPage title="Online now" narrative={`${fmt(d.online.length)} game screens open right now. This page refreshes every 15 seconds.`}>
      <section className="kpi-grid">
        <MetricCard label="Online" value={fmt(d.online.length)} definition="Game screens that reported in the last 90 seconds (the game reports every 45)." source="SpacetimeDB visitor table" />
        <MetricCard label="Racing" value={fmt(d.online.filter((x: any) => ["race", "live", "quali"].includes(x.screen)).length)} definition="Of those, the ones in a race, a live race or qualifying." source="SpacetimeDB visitor table" slot={2} />
        <MetricCard label="In the Academy" value={fmt(d.online.filter((x: any) => x.screen === "academy").length)} definition="Of those, the ones in a Racing Academy lesson." source="SpacetimeDB visitor table" slot={3} />
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Where they are" description="Screens open now.">
          <RankedBars rows={d.screens.map((s: any) => ({ label: SCREEN[s.label] ?? s.label, value: s.value }))} valueLabel="Screens" />
        </ChartCard>
        <ChartCard title="Online now" description="Team name the player chose, and the screen.">
          {d.online.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nobody has the game open right now.</p> :
            <ul className="divide-y text-sm">{d.online.map((x: any, i: number) => <li key={i} className="flex justify-between py-1.5"><span>{x.name}</span><span className="text-muted-foreground">{SCREEN[x.screen] ?? x.screen}</span></li>)}</ul>}
        </ChartCard>
      </div>
      <ChartCard title="Recently here" description="The last 50 screens that closed.">
        <ul className="divide-y text-sm">{d.recent.map((x: any, i: number) => <li key={i} className="flex justify-between py-1.5"><span>{x.name}</span><span className="text-muted-foreground">{SCREEN[x.screen] ?? x.screen} · {ago(x.seen)}</span></li>)}</ul>
      </ChartCard>
    </AdminPage>
  );
}

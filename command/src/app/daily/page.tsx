"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";
import { TimeSeries, RankedBars } from "@/components/admin/charts/Charts";
import { Rows } from "@/components/admin/Rows";

export default function Daily() {
  const { body: d, status, loading } = useScreen<any>("daily");
  if (loading) return <Loading title="Daily Grand Prix" />;
  if (!d) return <NotLoaded title="Daily Grand Prix" status={status} />;
  const t = d.todayBoard, rows = d.days.map((x: any) => ({ ...x, id: x.day, no: `#${x.day}`, where: `${x.flag ?? ""} ${x.venue}`, winner: x.top[0] ? `${x.top[0].team} (P${x.top[0].best})` : "–" }));
  return (
    <AdminPage title="Daily Grand Prix" narrative={t ? `Daily #${t.day} is in ${t.venue}: ${fmt(t.humans)} people and ${fmt(t.agents)} agents so far. ${fmt(d.totals.dailies)} Dailies have had entries.` : `No entries yet today (Daily #${d.today ?? "–"}).`}>
      {!d.on && <p role="alert" className="rounded-lg border p-3 text-sm">The leaderboards didn't answer. The service may be restarting.</p>}
      <section className="kpi-grid">
        <MetricCard label="Today, people" value={fmt(t?.humans ?? 0)} definition="People with a checked result on today's board (every run is replayed by the game's own engine before it counts)." source="leaderboards" spark={d.chart.map((x: any) => x.humans)} />
        <MetricCard label="Today, agents" value={fmt(t?.agents ?? 0)} definition="Players' agents that raced today's Daily for them. They keep the streak and sit on their own board." source="leaderboards" spark={d.chart.map((x: any) => x.agents)} slot={2} />
        <MetricCard label="Full-distance today" value={fmt(t?.full ?? 0)} definition="Runs on the full-distance Daily, a board of its own with the same circuit, grid and weather." source="leaderboards" slot={3} />
        <MetricCard label="All people's runs" value={fmt(d.totals.people)} definition="Every checked people's run on every Daily so far." source="leaderboards" slot={4} />
        <MetricCard label="All agent runs" value={fmt(d.totals.agents)} definition="Every agent run on every Daily so far." source="leaderboards" slot={5} />
      </section>
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Entries per Daily" description="Last 30 Dailies, people and agents." table={{ head: ["Day", "People", "Agents", "Full distance"], rows: d.chart.map((x: any) => [x.day, x.humans, x.agents, x.full]) }}>
          <TimeSeries data={d.chart} series={[{ key: "humans", label: "People" }, { key: "agents", label: "Agents", slot: 2 }]} kind="bar" stacked />
        </ChartCard>
        <ChartCard title="Busiest venues" description="People's runs by Daily venue.">
          <RankedBars rows={d.venues} valueLabel="People's runs" />
        </ChartCard>
      </div>
      <Rows rows={rows} caption="Every Daily" searchKeys={["where", "winner", "no"]} initialSort={{ key: "day", dir: "desc" }}
        cols={[{ key: "no", header: "Daily" }, { key: "date", header: "Date" }, { key: "where", header: "Venue" }, { key: "humans", header: "People", as: "num" }, { key: "agents", header: "Agents", as: "num" },
          { key: "full", header: "Full distance", as: "num" }, { key: "wins", header: "Won by a player", as: "num" }, { key: "winner", header: "Top of the people's board" }]} />
    </AdminPage>
  );
}

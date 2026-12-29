"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";
import { RankedBars, Histogram } from "@/components/admin/charts/Charts";
import { Rows } from "@/components/admin/Rows";

export default function Teams() {
  const { body: d, status, loading } = useScreen<any>("teams");
  if (loading) return <Loading title="Teams & race calls" />;
  if (!d) return <NotLoaded title="Teams & race calls" status={status} />;
  return (
    <AdminPage title="Teams & race calls" narrative={`${fmt(d.racing)} teams have raced, with ${fmt(d.totals.starts)} starts and ${fmt(d.totals.wins)} wins between them.`}>
      <section className="kpi-grid">
        <MetricCard label="Teams that raced" value={fmt(d.racing)} definition="Saves with at least one race start." source="game saves" />
        <MetricCard label="Race starts" value={fmt(d.totals.starts)} definition="Every race that counted, across all teams (not Academy or free practice)." source="game saves" slot={2} />
        <MetricCard label="Wins" value={fmt(d.totals.wins)} definition="Races a player's car won." source="game saves" slot={3} />
        <MetricCard label="Podiums" value={fmt(d.totals.podiums)} definition="Top-three finishes." source="game saves" slot={4} />
        <MetricCard label="Beginner assist on" value={fmt(d.assist)} definition="Teams that let the engineer call the pit stops." source="game saves" slot={5} />
      </section>
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard title="Who makes the calls" description="Team Principal (you) or Autonomous (the strategist)."><RankedBars rows={d.modes} valueLabel="Teams" /></ChartCard>
        <ChartCard title="Engineer voice" description="Which voice reads the calls."><RankedBars rows={d.voices} valueLabel="Teams" slot={2} /></ChartCard>
        <ChartCard title="Races per team" description="Teams by number of race starts."><Histogram bins={d.starts} xLabel="Race starts" /></ChartCard>
      </div>
      <Rows rows={d.top} caption="Winningest teams" searchKeys={["team", "code"]}
        cols={[{ key: "team", header: "Team" }, { key: "code", header: "Code" }, { key: "starts", header: "Races", as: "num" }, { key: "wins", header: "Wins", as: "num" }, { key: "podiums", header: "Podiums", as: "num" },
          { key: "dailies", header: "Dailies", as: "num" }, { key: "streak", header: "Streak", as: "num" }]} />
    </AdminPage>
  );
}

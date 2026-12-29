"use client";
import { useScreen, fmt, pct } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";
import { RankedBars, Histogram } from "@/components/admin/charts/Charts";

export default function Academy() {
  const { body: d, status, loading } = useScreen<any>("academy");
  if (loading) return <Loading title="Season & Academy" />;
  if (!d) return <NotLoaded title="Season & Academy" status={status} />;
  return (
    <AdminPage title="Season & Academy" narrative={`${fmt(d.graduates)} of ${fmt(d.saves)} saves have finished all five Racing Academy lessons. ${fmt(d.rounds)} have raced at least one season round.`}>
      <section className="kpi-grid">
        <MetricCard label="Academy graduates" value={fmt(d.graduates)} sub={pct(d.graduates, d.saves)} definition="Saves with all five lessons done (the Academy graduate trophy)." source="game saves" />
        <MetricCard label="Started the Academy" value={fmt(d.saves - (d.spread[0]?.value ?? 0))} definition="Saves with at least one lesson done." source="game saves" slot={2} />
        <MetricCard label="Racing a season" value={fmt(d.rounds)} definition="Saves with at least one result in the 25-round season." source="game saves" slot={3} />
        <MetricCard label="Trophies won" value={fmt(d.trophies)} definition="All trophies across every save." source="game saves" slot={4} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Lessons done" description="How many saves have finished each lesson.">
          <RankedBars rows={d.lessons} valueLabel="Saves" />
        </ChartCard>
        <ChartCard title="Lessons per player" description="Saves by how many of the five lessons are done.">
          <Histogram bins={d.spread} xLabel="Lessons done" />
        </ChartCard>
      </div>
      <ChartCard title="Which season" description="Saves racing a season, by season number.">
        <RankedBars rows={d.seasons} valueLabel="Saves" slot={3} />
      </ChartCard>
    </AdminPage>
  );
}

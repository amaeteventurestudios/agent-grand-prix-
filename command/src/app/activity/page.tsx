"use client";
import { useScreen, fmt, pctOf } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard, CohortHeatmap } from "@/components/admin/charts/Panels";
import { TimeSeries } from "@/components/admin/charts/Charts";

export default function Activity() {
  const { body: d, status, loading } = useScreen<any>("activity");
  if (loading) return <Loading title="Audience & retention" />;
  if (!d) return <NotLoaded title="Audience & retention" status={status} />;
  const r = d.ret;
  return (
    <AdminPage title="Audience & retention" narrative={`${fmt(d.dau)} active today, ${fmt(d.wau)} this week, ${fmt(d.mau)} this month. ${fmt(d.everActive)} people have been active at least once.`}>
      <section className="kpi-grid">
        <MetricCard label="Daily actives" value={fmt(d.dau)} definition="Different people active today (UTC): opened the game or raced a Daily." source="visit days + Daily boards" spark={d.daily.slice(-30).map((x: any) => x.active)} />
        <MetricCard label="Weekly actives" value={fmt(d.wau)} definition="Different people active in the last 7 days." source="visit days + Daily boards" slot={2} />
        <MetricCard label="Monthly actives" value={fmt(d.mau)} definition="Different people active in the last 30 days." source="visit days + Daily boards" slot={3} />
        <MetricCard label="Stickiness" value={pctOf(d.stickiness)} definition="Daily actives divided by monthly actives. 20% or more is good for a daily game." source="computed" slot={4} />
        <MetricCard label="Devices today" value={fmt(d.devicesToday)} definition="Different devices that opened the game today (a keyed hash of a random id the device keeps; no fingerprinting)." source="visit days" slot={5} />
        {[["Day 1", r.d1], ["Day 7", r.d7], ["Day 30", r.d30], ["Day 90", r.d90]].map(([l, x]: any, i) => (
          <MetricCard key={l} label={`Return after ${l.toLowerCase()}`} value={pctOf(x.pct)} sub={`${fmt(x.n)} of ${fmt(x.of)}`} slot={(i % 5) + 1}
            definition={`Of people whose first active day was at least ${l.slice(4)} day(s) ago, the share active again ${l.slice(4)} or more days after it.`} source="visit days + Daily boards" />))}
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Active people per day" description="Last 90 days." table={{ head: ["Day", "Active", "Accounts", "Guests", "Devices"], rows: d.daily.map((x: any) => [x.day, x.active, x.accounts, x.guests, x.devices]) }}>
          <TimeSeries data={d.daily} series={[{ key: "active", label: "Active people" }]} />
        </ChartCard>
        <ChartCard title="New people per day" description="First day ever active, last 90 days." table={{ head: ["Day", "New"], rows: d.newPerDay.map((x: any) => [x.day, x.n]) }}>
          <TimeSeries data={d.newPerDay.map((x: any) => ({ day: x.day, n: x.n }))} series={[{ key: "n", label: "New people", slot: 2 }]} kind="bar" />
        </ChartCard>
      </div>
      <ChartCard title="Weekly cohorts" description="People grouped by the week (Monday) they were first active, and the share active again in each later week.">
        <CohortHeatmap rows={d.cohorts} periods={d.periods} />
      </ChartCard>
      <p className="text-xs text-muted-foreground">{d.countingSince ? `Visits counted since ${d.countingSince}.` : "Visits start counting with this release."} Before that, someone counts as active on a day only if they raced that day's Daily. {!d.on.board && "The leaderboards didn't answer, so Dailies are missing from these numbers."}</p>
    </AdminPage>
  );
}

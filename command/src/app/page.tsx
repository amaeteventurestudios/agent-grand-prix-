"use client";
import Link from "next/link";
import { useScreen, fmt, pctOf } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard, Exceptions } from "@/components/admin/charts/Panels";
import { TimeSeries } from "@/components/admin/charts/Charts";

export default function Overview() {
  const { body: d, status, loading } = useScreen<any>("overview");
  if (loading) return <Loading title="Overview" />;
  if (!d) return <NotLoaded title="Overview" status={status} />;
  const k = d.kpis;
  return (
    <AdminPage title="Overview" narrative={d.narrative}>
      <section className="kpi-grid">
        <MetricCard label="Signed-up players" value={fmt(k.players)} sub={`${fmt(k.newWeek)} new this week`} definition="Accounts made from Agent Grand Prix (Google or email code). Guests who never signed in are not counted." source="accounts service → Novenique Core" spark={d.spark.signups} />
        <MetricCard label="Active today" value={fmt(k.dau)} definition="People (accounts and guests) who opened the game or raced a Daily today, UTC. An agent racing for an absent player does not count." source="visit days + Daily boards" spark={d.spark.dau} slot={2} />
        <MetricCard label="Active this week" value={fmt(k.wau)} definition="Different people active in the last 7 days." source="visit days + Daily boards" slot={3} />
        <MetricCard label="Active this month" value={fmt(k.mau)} sub={k.stickiness !== null ? `${k.stickiness}% come daily` : undefined} definition="Different people active in the last 30 days. 'Come daily' is today's actives divided by the month's (stickiness)." source="visit days + Daily boards" slot={4} />
        <MetricCard label="Online now" value={fmt(k.online)} sub={k.racing !== null ? `${fmt(k.racing)} racing` : undefined} definition="Game screens open in the last 90 seconds, from the game's presence in SpacetimeDB." source="SpacetimeDB visitor table" slot={5} />
        <MetricCard label="Come back after day 1" value={pctOf(k.d1.pct)} sub={`${fmt(k.d1.n)} of ${fmt(k.d1.of)}`} definition="Of people whose first day was at least a day ago, the share active again on a later day." source="visit days + Daily boards" slot={1} />
        <MetricCard label="Come back after a week" value={pctOf(k.d7.pct)} sub={`${fmt(k.d7.n)} of ${fmt(k.d7.of)}`} definition="Of people whose first day was at least 7 days ago, the share active again 7 or more days later." source="visit days + Daily boards" slot={2} />
        <MetricCard label="Today's Daily" value={`${fmt(k.todayPeople)} people`} sub={`${fmt(k.todayAgents)} agents`} definition="Checked results on today's Daily Grand Prix board. People and agents are ranked apart." source="leaderboards" spark={d.spark.daily} slot={3} />
        <MetricCard label="Anti-Bot Passes" value={fmt(k.passes)} definition="Pass holders whose paid period hasn't ended." source="accounts service → Novenique Core passes" slot={4} />
      </section>
      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Active people per day" description="Last 30 days, accounts and guests stacked." table={{ head: ["Day", "Accounts", "Guests"], rows: d.chart.map((x: any) => [x.day, x.accounts, x.guests]) }}
          footer={d.countingSince ? `Visits are counted from ${d.countingSince}; before that a day counts someone only if they raced a Daily.` : "Visits start counting with this release; until then a day counts someone only if they raced a Daily."}>
          <TimeSeries data={d.chart} series={[{ key: "accounts", label: "Accounts" }, { key: "guests", label: "Guests", slot: 2 }]} stacked kind="bar" />
        </ChartCard>
        <ChartCard title="Needs attention" description="Services down, missing data or a warning sign.">
          <Exceptions items={d.exceptions} empty="Everything is running." />
          {d.today && <div className="mt-4 rounded-lg border p-3 text-sm"><p className="font-semibold">Daily #{d.today.day} · {d.today.flag} {d.today.venue}</p>
            <ol className="mt-1 list-decimal ps-5">{d.today.top.map((t: any) => <li key={t.place}>{t.team} <span className="text-muted-foreground">P{t.best} · {t.pts} pts</span></li>)}</ol>
            <Link className="link mt-1 inline-block" href="/daily/">All Dailies</Link></div>}
        </ChartCard>
      </div>
    </AdminPage>
  );
}

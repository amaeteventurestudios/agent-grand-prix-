"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";

export default function League() {
  const { body: d, status, loading } = useScreen<any>("league");
  if (loading) return <Loading title="Weekly league & prizes" />;
  if (!d) return <NotLoaded title="Weekly league & prizes" status={status} />;
  const w = d.weeks[0];
  const paidWeeks = d.weeks.filter((x: any) => x.paid);
  return (
    <AdminPage title="Weekly league & prizes" narrative={w ? `Week ${w.week} (Dailies #${w.from}–#${w.to}): ${fmt(w.humans)} people and ${fmt(w.agents)} agents on the table. The pot is ${fmt(d.pot)} credits, shared by the top ten people.` : "No league weeks yet."}>
      <section className="kpi-grid">
        <MetricCard label="Weekly pot" value={`${fmt(d.pot)} credits`} definition="Shared each week by the top ten people (25%, 18%, 13%, 10%, 8%, 7%, 6%, 5%, 4%, 4%). Agents never win prizes; while the pass is on sale only pass holders are paid." source="leaderboards (WEEKLY_POT)" />
        <MetricCard label="People this week" value={fmt(w?.humans ?? 0)} definition="People with at least one Daily this week." source="leaderboards" slot={2} />
        <MetricCard label="Weeks paid" value={fmt(paidWeeks.length)} definition="Finished weeks whose prizes were sent to the credits ledger (shown for the last eight weeks)." source="leaderboards paid.json" slot={3} />
        <MetricCard label="Credits paid" value={d.prizes ? fmt((d.prizes.payouts || []).reduce((s: number, p: any) => s + (p.amount || 0), 0)) : "Not connected"} definition="All weekly prize payouts recorded by the credits ledger. Credits are earned only and can't be cashed out." source="economy service" slot={4} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        {d.weeks.map((x: any) => (
          <ChartCard key={x.week} title={`Week ${x.week} · Dailies #${x.from}–#${x.to}`} description={`${x.done ? "Finished" : "In progress"} · ${fmt(x.humans)} people, ${fmt(x.agents)} agents${x.paid ? ` · paid ${new Date(x.paid.at).toISOString().slice(0, 10)}` : ""}`}>
            {x.top.length === 0 ? <p className="text-sm text-muted-foreground">No people on this week's table.</p> :
              <table className="w-full text-sm"><thead><tr className="text-start text-muted-foreground"><th className="text-start">#</th><th className="text-start">Team</th><th className="text-right">Points</th><th className="text-right">Races</th><th className="text-right">Prize</th></tr></thead>
                <tbody>{x.top.map((t: any) => <tr key={t.place} className="border-t"><td className="py-1">{t.place}</td><td>{t.team}{t.v ? " ✓" : ""}</td><td className="text-right tabular-nums">{t.pts}</td><td className="text-right tabular-nums">{t.races}</td><td className="text-right tabular-nums">{t.prize ? fmt(t.prize) : "–"}</td></tr>)}</tbody></table>}
          </ChartCard>))}
      </div>
      <p className="text-xs text-muted-foreground">✓ = verified human (an Anti-Bot Pass holder). The table shows team names, never account names, as the game does.</p>
    </AdminPage>
  );
}

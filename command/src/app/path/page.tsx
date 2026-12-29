"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard, Funnel } from "@/components/admin/charts/Panels";

export default function Path() {
  const { body: d, status, loading } = useScreen<any>("path");
  if (loading) return <Loading title="New-player path" />;
  if (!d) return <NotLoaded title="New-player path" status={status} />;
  const s = d.steps, worst = s.slice(1).map((x: any, i: number) => ({ ...x, keep: s[i].n ? x.n / s[i].n : 1, from: s[i].label })).sort((a: any, b: any) => a.keep - b.keep)[0];
  return (
    <AdminPage title="New-player path" narrative={worst && s[0].n ? `The biggest drop is from "${worst.from}" to "${worst.label}": ${Math.round(worst.keep * 100)}% make it.` : "From signing up to coming back. Steps fill in as players sign up."}>
      <section className="kpi-grid">
        <MetricCard label="Signed up" value={fmt(s[0].n)} definition="Accounts made from Agent Grand Prix." source="Novenique Core" />
        <MetricCard label="Guests with a save" value={fmt(d.guests.saves)} sub={`${fmt(d.guests.raced)} raced`} definition="Saves kept on the server for people who never signed in. Racing needs an account, so most guests stop at the welcome screen." source="game saves" slot={2} />
        <MetricCard label="Started the Academy" value={fmt(d.academy.started)} sub={`${fmt(d.academy.graduates)} graduated`} definition="Accounts with at least one Racing Academy lesson done. The Academy is optional, so it sits beside the path rather than in it." source="game saves" slot={3} />
      </section>
      <ChartCard title="From sign-up to habit" description="Each step counts accounts that reached it and every step before it. The percentage is of the step before.">
        <Funnel steps={s} />
      </ChartCard>
    </AdminPage>
  );
}

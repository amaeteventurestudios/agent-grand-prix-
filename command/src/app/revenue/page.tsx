"use client";
import { useScreen, fmt, money, pctOf } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard } from "@/components/admin/charts/Panels";
import { HelpTip } from "@/components/admin/HelpTip";
import { Rows } from "@/components/admin/Rows";

export default function Revenue() {
  const { body: d, status, loading } = useScreen<any>("revenue");
  if (loading) return <Loading title="Anti-Bot Pass & revenue" />;
  if (!d) return <NotLoaded title="Anti-Bot Pass & revenue" status={status} />;
  const rows = d.passes.map((p: any) => ({ ...p, paidText: money(p.paid) }));
  return (
    <AdminPage title="Anti-Bot Pass & revenue" narrative={`${fmt(d.active)} active passes (${fmt(d.renewing)} renewing), ${money(d.revenue)} recorded from Stripe so far.`}
      actions={<HelpTip label="Anti-Bot Pass" what="A Stripe subscription that marks a verified human, unlocks every mode and makes the weekly prizes payable." why="It is the game's only money." todo="Refunds, cancellations and receipts are handled in the Stripe dashboard." />}>
      {!d.on && <p role="alert" className="rounded-lg border p-3 text-sm">The pass list didn't load. The accounts service or Novenique Core may be restarting.</p>}
      <section className="kpi-grid">
        <MetricCard label="Active passes" value={fmt(d.active)} definition="Pass holders whose paid period hasn't ended." source="passes" />
        <MetricCard label="Renewing" value={fmt(d.renewing)} definition="Active passes Stripe will charge again." source="passes" slot={2} />
        <MetricCard label="Ended" value={fmt(d.ended)} definition="Passes whose period ran out." source="passes" slot={3} />
        <MetricCard label="Revenue to date" value={money(d.revenue)} definition="Every paid pass invoice recorded from Stripe's webhooks, before Stripe's fees." source="passes" slot={4} />
        <MetricCard label="Paying share" value={pctOf(d.conversion)} definition="Active passes divided by signed-up players." source="passes + accounts" slot={5} />
      </section>
      <Rows rows={rows} caption="Pass holders" searchKeys={["who", "id"]} empty="No passes yet."
        cols={[{ key: "who", header: "Player" }, { key: "plan", header: "Plan" }, { key: "since", header: "Since", as: "day" }, { key: "until", header: "Until", as: "day" },
          { key: "status", header: "Status", as: "pill", tone: { "Active, renews": "good", "Active, cancelled": "warn", Ended: "neutral" } }, { key: "paidText", header: "Paid" }]} />
    </AdminPage>
  );
}

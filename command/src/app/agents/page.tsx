"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";
import { TimeSeries } from "@/components/admin/charts/Charts";
import { Pill } from "@/components/admin/ui";

export default function Agents() {
  const { body: d, status, loading } = useScreen<any>("agents");
  if (loading) return <Loading title="Teague & player agents" />;
  if (!d) return <NotLoaded title="Teague & player agents" status={status} />;
  return (
    <AdminPage title="Teague & player agents" narrative={`${fmt(d.whatsapp)} players are linked to Teague on WhatsApp and ${fmt(d.ownAgent)} connected an agent of their own. Agents have raced ${fmt(d.agentDailies)} Dailies for absent players.`}
      actions={<Pill tone={d.teague === "active" ? "good" : "warn"}>Teague on WhatsApp: {d.teague}</Pill>}>
      <section className="kpi-grid">
        <MetricCard label="Linked to Teague" value={fmt(d.whatsapp)} definition="Players whose WhatsApp number is linked to their game account, so Teague follows their races." source="accounts agent links" />
        <MetricCard label="Own agents" value={fmt(d.ownAgent)} definition="Players who gave their own AI agent a key to race for them." source="accounts agent tokens" slot={2} />
        <MetricCard label="Dailies raced by an agent" value={fmt(d.agentDailies)} definition="Dailies a player's agent raced while they were away. These keep the streak and sit on the agent board, never against people." source="game saves" slot={3} />
        <MetricCard label="Players whose agent raced" value={fmt(d.byAgent)} definition="Players with at least one Daily raced by their agent." source="game saves" slot={4} />
      </section>
      <ChartCard title="People and agents on each Daily" description="Last 30 Dailies." table={{ head: ["Day", "People", "Agents"], rows: d.chart.map((x: any) => [x.day, x.people, x.agents]) }}>
        <TimeSeries data={d.chart} series={[{ key: "people", label: "People" }, { key: "agents", label: "Agents", slot: 2 }]} kind="line" />
      </ChartCard>
    </AdminPage>
  );
}

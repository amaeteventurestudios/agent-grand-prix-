"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard, ChartCard } from "@/components/admin/charts/Panels";
import { Pill } from "@/components/admin/ui";

const ABOUT: Record<string, string> = { caddy: "Web server and HTTPS for every site on this machine", "agp-accounts": "Sign-in, saves, passes", "agp-board": "Daily leaderboards and weekly prizes", "agp-live": "Live ten-team races",
  "agp-radio": "Team radio, drivers' brain and voices", "agp-memory": "Team memory", "agp-command": "This Command Center's data", "agent-grand-prix": "Teague on WhatsApp", "agp-llm": "Free local AI model", spacetimedb: "Who is online (presence)" };
const SRC: Record<string, string> = { players: "Sign-ups (Novenique Core)", passes: "Passes", saves: "Game saves", visits: "Visit days", board: "Daily boards", live: "Live rooms", presence: "Who is online", economy: "Credits ledger (prizes)" };
export default function Health() {
  const { body: d, status, loading } = useScreen<any>("health", 30_000);
  if (loading) return <Loading title="System health" />;
  if (!d) return <NotLoaded title="System health" status={status} />;
  const svc = Object.entries(d.services) as [string, string][], up = svc.filter(([, v]) => v === "active").length;
  return (
    <AdminPage title="System health" narrative={`${up} of ${svc.length} services running. ${d.checks.filter((c: any) => c.ok).length} of ${d.checks.length} health checks answered.`}>
      <section className="kpi-grid">
        <MetricCard label="Services running" value={`${up} of ${svc.length}`} definition="systemd units for the game on this server that are active." source="systemctl is-active" />
        <MetricCard label="Health checks" value={`${d.checks.filter((c: any) => c.ok).length} of ${d.checks.length}`} definition="Each service's own health address answered within 4 seconds." source="local health routes" slot={2} />
        <MetricCard label="Command Center memory" value={`${fmt(Math.round(d.memory / 1048576))} MB`} definition="Memory used by this Command Center's data service (capped at 200 MB)." source="process" slot={3} />
      </section>
      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Services" description="Every game service on the server.">
          <ul className="divide-y text-sm">{svc.map(([k, v]) => <li key={k} className="flex items-center justify-between gap-2 py-1.5"><span><b>{k}</b><span className="block text-xs text-muted-foreground">{ABOUT[k]}</span></span><Pill tone={v === "active" ? "good" : v === "inactive" && k === "agp-llm" ? "neutral" : "bad"}>{v}</Pill></li>)}</ul>
        </ChartCard>
        <div className="flex flex-col gap-4">
          <ChartCard title="Health checks" description="How long each took to answer.">
            <ul className="divide-y text-sm">{d.checks.map((c: any) => <li key={c.name} className="flex justify-between py-1.5"><span>{c.name}</span><span>{c.ok ? <Pill tone="good">{c.ms} ms</Pill> : <Pill tone="bad">no answer</Pill>}</span></li>)}</ul>
          </ChartCard>
          <ChartCard title="Data sources" description="What this snapshot could read.">
            <ul className="divide-y text-sm">{Object.entries(d.sources).map(([k, v]) => <li key={k} className="flex justify-between py-1.5"><span>{SRC[k] ?? k}</span><Pill tone={v ? "good" : "warn"}>{v ? "read" : "missing"}</Pill></li>)}</ul>
          </ChartCard>
        </div>
      </div>
    </AdminPage>
  );
}

"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard } from "@/components/admin/charts/Panels";

const on = (b: any) => (b ? "On" : "Off");
export default function AI() {
  const { body: d, status, loading } = useScreen<any>("ai");
  if (loading) return <Loading title="Team memory & driver brains" />;
  if (!d) return <NotLoaded title="Team memory & driver brains" status={status} />;
  const r = d.radio || {}, m = d.memory || {};
  return (
    <AdminPage title="Team memory & driver brains" narrative={`Drivers' AI brain is ${on(r.brain).toLowerCase()}, the free model is ${d.llm}, and team memory ${m.on ? `remembers ${fmt(m.players)} players` : "is off"}.`}>
      <section className="kpi-grid">
        <MetricCard label="Drivers' AI brain" value={on(r.brain)} definition="Nova and Echo answer in free conversation through Claude. Off means they answer from the rules brain." source="team radio /api/radio/health" />
        <MetricCard label="Free local model" value={d.llm === "active" ? "On" : d.llm} definition="The free model on this server (llama-server) that answers radio chat at no cost." source="systemd agp-llm" slot={2} />
        <MetricCard label="Radio interpreter" value={on(r.interpreter)} definition="Jev places team-radio phrases the game's own matcher can't. Voice calls still work without it." source="team radio" slot={3} />
        <MetricCard label="Driver voices" value={on(r.voice)} definition="Kokoro speaks the drivers' answers." source="team radio" slot={4} />
        <MetricCard label="Team memory" value={on(m.on)} sub={m.learns ? "reads chats" : "race results only"} definition="Teague and the drivers remember each signed-in player (mem0, one file per player). It reads chats with Claude only when its key is set." source="team memory /memory/health" slot={5} />
        <MetricCard label="Players remembered" value={fmt(m.players)} definition="Players with a memory file. Only the count is shown here, never what is remembered." source="team memory" slot={1} />
        <MetricCard label="Model reads a day" value={m.limits ? `${fmt(m.limits.perDay)} per player` : "–"} definition="How many times a day memory may read one player's chats with a model (MEMORY_DAILY_CAP)." source="team memory" slot={2} />
      </section>
      {m.why && <p role="alert" className="rounded-lg border p-3 text-sm">Team memory says: {m.why}</p>}
    </AdminPage>
  );
}

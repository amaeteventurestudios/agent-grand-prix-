"use client";
import { useScreen, fmt } from "@/lib/staff";
import { AdminPage, NotLoaded, Loading } from "@/components/admin/AdminPage";
import { MetricCard } from "@/components/admin/charts/Panels";
import { Rows } from "@/components/admin/Rows";

export default function Players() {
  const { body: d, status, loading } = useScreen<any>("players");
  if (loading) return <Loading title="Players" />;
  if (!d) return <NotLoaded title="Players" status={status} />;
  if (!d.players) return <NotLoaded title="Players" status={502} />;
  const rows = d.players.map((p: any) => ({ ...p, teamLine: p.team ? `${p.team}${p.code ? ` (${p.code})` : ""}` : "no team yet", raced: p.starts > 0 ? "Has raced" : "Never raced" }));
  const raced = rows.filter((r: any) => r.starts > 0).length;
  return (
    <AdminPage title="Players" narrative={`${fmt(rows.length)} signed-up accounts, most recently active first, plus ${fmt(d.guests)} guest saves that never signed in.`}>
      <section className="kpi-grid">
        <MetricCard label="Accounts" value={fmt(rows.length)} definition="Signed-up Agent Grand Prix accounts." source="Novenique Core" />
        <MetricCard label="Have raced" value={fmt(raced)} definition="Accounts whose save has at least one race start." source="game saves" slot={2} />
        <MetricCard label="Never raced" value={fmt(rows.length - raced)} definition="Signed up but never started a race: the first place players drop off." source="game saves" slot={3} />
        <MetricCard label="With Teague" value={fmt(rows.filter((r: any) => r.whatsapp).length)} definition="Accounts linked to Teague on WhatsApp." source="agent links" slot={4} />
        <MetricCard label="Pass holders" value={fmt(rows.filter((r: any) => r.pass).length)} definition="Accounts with an active Anti-Bot Pass." source="passes" slot={5} />
      </section>
      <Rows rows={rows} caption="Players" searchKeys={["who", "handle", "email", "teamLine", "id"]} filter={{ key: "raced", label: "Raced", options: [{ value: "Has raced", label: "Has raced" }, { value: "Never raced", label: "Never raced" }] }}
        cols={[{ key: "who", header: "Player", as: "sub", sub: "handle" }, { key: "email", header: "Email" }, { key: "teamLine", header: "Team" }, { key: "starts", header: "Races", as: "num" }, { key: "wins", header: "Wins", as: "num" },
          { key: "dailies", header: "Dailies", as: "num" }, { key: "streak", header: "Streak", as: "num" }, { key: "lessons", header: "Lessons", as: "num" }, { key: "pass", header: "Pass", as: "pill", tone: { Pass: "good" } },
          { key: "daysSeen", header: "Days seen", as: "num" }, { key: "joined", header: "Joined", as: "day" }, { key: "lastSeen", header: "Last seen", as: "ago" }, { key: "id", header: "Account id" }]} />
    </AdminPage>
  );
}

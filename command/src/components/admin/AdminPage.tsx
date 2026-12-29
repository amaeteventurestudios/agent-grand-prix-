// Workspace header: title, one-sentence narrative ("what is happening, what changed"), freshness. Full width; card rows
// use the adaptive `kpi-grid` (command.css). From Palasora's Command Center, without its country and edition filters.
export function AdminPage({ title, narrative, children, actions, scope }: { title: string; narrative: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode; scope?: string }) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-4" data-testid="admin-page">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[24px] font-extrabold tracking-tight sm:text-[28px]">{title}</h1>
          <p className="mt-0.5 max-w-[80ch] text-sm text-muted-foreground" data-testid="narrative">{narrative}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <p className="text-xs text-muted-foreground">{scope ? `${scope} · ` : ""}updated {new Date().toISOString().slice(11, 16)} UTC from live game records · refreshes every minute</p>
      {children}
    </div>
  );
}

/** Shown when the game server didn't answer for one page. */
export function NotLoaded({ title, status }: { title: string; status: number }) {
  return <AdminPage title={title} narrative="The game server didn't send this page's data."><p role="alert" className="rounded-lg border border-[var(--danger)] bg-card p-3 font-semibold text-danger">Couldn't load ({status}). Try again in a minute; System health shows whether the server is up.</p></AdminPage>;
}

/** While a page's numbers are on their way. */
export function Loading({ title }: { title: string }) {
  return <AdminPage title={title} narrative="Loading the latest numbers…"><div className="kpi-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl border bg-card" />)}</div></AdminPage>;
}

"use client";
// The Command Center frame: asks who you are once, then shows the gate or the sidebar and the page.
import { useEffect, useState } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { AdminSidebar } from "./AdminSidebar";
import { PageHelp } from "./PageHelp";
import { Gate } from "./Gate";
import { staffFetch } from "@/lib/staff";

type Me = { user: { id: string; name?: string | null; handle?: string | null }; staff: { role: string; name: string | null } | null; claimable: boolean };

export function Shell({ children }: { children: React.ReactNode }) {
  const [r, set] = useState<{ status: number; body: Me | null } | null>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => { staffFetch<Me>("me").then(set); setOpen(!document.cookie.includes("sidebar_state=false")); }, []);
  if (!r) return <main className="grid min-h-svh place-items-center text-muted-foreground" aria-busy="true">Opening the Command Center…</main>;
  const me = r.status === 200 ? r.body : null;
  if (r.status === 401) return <Gate kind="signin" />;
  if (!me) return <Gate kind="down" />;
  if (!me.staff) return <Gate kind="claim" name={me.user.name ?? me.user.handle} claimable={me.claimable} />;
  return (
    <SidebarProvider defaultOpen={open}>
      <AdminSidebar user={me.staff.name ?? me.user.name ?? me.user.handle ?? "Staff"} role={me.staff.role} />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/95 px-3 backdrop-blur sm:px-4">
          <SidebarTrigger aria-label="Toggle Command Center navigation" />
          <Separator orientation="vertical" className="h-5" />
          <p className="font-semibold">Command Center</p>
          <Badge variant="outline" className="ms-1 border-[var(--primary)] text-[var(--primary)]">Live game</Badge>
          <span className="ms-auto"><PageHelp /></span>
        </header>
        <div className="min-w-0 p-3 sm:p-6" data-testid="admin-content">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

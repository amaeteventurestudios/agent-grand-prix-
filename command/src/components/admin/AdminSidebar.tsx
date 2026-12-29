"use client";
// Command Center navigation, grouped the way Palasora's and Periodic Empire's Command Centers are, with Agent Grand
// Prix's own screens in each group. Paths are inside /command (Next adds the base path).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, ArrowLeft, Bot, BrainCircuit, CalendarDays, Flag, GraduationCap, HeartPulse, LayoutDashboard, Radio, Route, Settings, Trophy, UserCog, Users, UsersRound, Wallet, Zap, Gamepad2 } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarRail } from "@/components/ui/sidebar";

type Item = [string, string, React.ComponentType<{ className?: string }>];
export const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Overview", items: [["/", "Overview", LayoutDashboard]] },
  { title: "Audience", items: [["/activity", "Audience & retention", Users], ["/players", "Players", UsersRound], ["/online", "Online now", Activity], ["/path", "New-player path", Route]] },
  { title: "Racing", items: [["/daily", "Daily Grand Prix", CalendarDays], ["/league", "Weekly league & prizes", Trophy], ["/live", "Live races", Zap], ["/academy", "Season & Academy", GraduationCap], ["/teams", "Teams & race calls", Flag]] },
  { title: "Agents & AI", items: [["/agents", "Teague & player agents", Bot], ["/ai", "Team memory & driver brains", BrainCircuit]] },
  { title: "Commerce", items: [["/revenue", "Anti-Bot Pass & revenue", Wallet]] },
  { title: "Operations", items: [["/health", "System health", HeartPulse], ["/audit", "Settings & audit", Settings], ["/staff", "Staff & access", UserCog]] },
];

export function AdminSidebar({ user, role }: { user: string; role: string }) {
  const path = (usePathname() ?? "").replace(/\/$/, "") || "/";
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  return (
    <Sidebar collapsible="icon" data-testid="admin-sidebar">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1 group-data-[collapsible=icon]:hidden">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-sm font-extrabold text-primary-foreground">GP</span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Command Center</p>
            <p className="truncate font-bold">Agent Grand Prix</p>
            <p className="truncate text-xs text-muted-foreground" data-testid="admin-role">{user} · {role}</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {GROUPS.map((g) => (
          <SidebarGroup key={g.title}>
            <SidebarGroupLabel>{g.title}</SidebarGroupLabel>
            <SidebarGroupContent><SidebarMenu>
              {g.items.map(([href, label, Icon]) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton asChild isActive={active(href)} tooltip={label}><Link href={href === "/" ? "/" : `${href}/`}><Icon className="size-4" />{label}</Link></SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu></SidebarGroupContent>
          </SidebarGroup>
        ))}
        <SidebarGroup>
          <SidebarGroupLabel>The game</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>
            <SidebarMenuItem><SidebarMenuButton asChild tooltip="Play the game"><a href="/play"><Gamepad2 className="size-4" />Open the game</a></SidebarMenuButton></SidebarMenuItem>
            <SidebarMenuItem><SidebarMenuButton asChild tooltip="Teague on Jisste"><a href="/jisste"><Radio className="size-4" />Jisste</a></SidebarMenuButton></SidebarMenuItem>
          </SidebarMenu></SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter><SidebarMenu><SidebarMenuItem><SidebarMenuButton asChild tooltip="Back to agentgrandprix.com"><a href="/"><ArrowLeft className="size-4" />Back to agentgrandprix.com</a></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

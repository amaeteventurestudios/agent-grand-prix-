// The Command Center: agentgrandprix.com/command. Palasora's Command Center kit (sidebar groups, metric cards, charts,
// tables, help tips) in Agent Grand Prix's race-control look. Staff only: server/command.mjs checks the game sign-in.
import type { Metadata } from "next";
import { Shell } from "@/components/admin/Shell";
import "./globals.css";

export const metadata: Metadata = { title: { default: "Command Center · Agent Grand Prix", template: "%s · Command Center" }, robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <head>
        <meta name="theme-color" content="#050A17" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Barlow+Semi+Condensed:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}

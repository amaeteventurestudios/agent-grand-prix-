"use client";
// What someone sees at /command before they're let in: sign in, or (signed in but not staff) the one-time owner password.
import { Card, CardContent } from "@/components/ui/card";

const WRONG: Record<string, string> = { wrong: "That isn't the owner password.", wait: "Too many tries. Wait an hour and try again.", taken: "The Command Center already has an owner. Ask them to add you.", off: "The owner password isn't set on the server yet. Add the OWNER_PASSWORD secret in GitHub and deploy again." };

// the game's own sign-in (server/accounts.mjs), sent back here afterwards
async function signIn() {
  try { const j = await (await fetch("/api/me/signin?via=google&back=/command/", { credentials: "same-origin" })).json(); if (j.url) location.href = j.url; } catch { location.href = "/play"; }
}

export function Gate({ kind, name, claimable }: { kind: "signin" | "claim" | "down"; name?: string | null; claimable?: boolean }) {
  const code = typeof window !== "undefined" ? new URLSearchParams(location.search).get("code") : null;
  return (
    <main className="grid min-h-svh place-items-center p-4">
      <Card className="w-full max-w-md py-8 text-center">
        <CardContent className="flex flex-col items-center gap-4 px-6">
          <span className="grid size-12 place-items-center rounded-xl bg-primary text-lg font-extrabold text-primary-foreground">GP</span>
          <h1 className="text-3xl font-extrabold tracking-tight">Command Center</h1>
          {kind === "signin" && <>
            <p className="text-muted-foreground">Sign in with your Agent Grand Prix account, the same one you race with.</p>
            <button type="button" onClick={signIn} className="inline-flex h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:brightness-105">Sign in with Google</button>
            <p className="text-sm text-muted-foreground">Use an email code instead? Sign in from My account in <a className="link" href="/play">the game</a>, then come back to <a className="link" href="/command/">/command</a>.</p>
          </>}
          {kind === "claim" && <>
            <p className="text-muted-foreground">You're signed in{name ? ` as ${name}` : ""}, but this account isn't on the staff list yet.</p>
            {claimable ? <>
              <p className="text-sm text-muted-foreground">The owner opens it once with the owner password, the same one as the owner screen. Other staff are added by the owner.</p>
              <form method="post" action="/api/command/claim" className="flex w-full flex-col gap-2">
                <input name="code" type="password" placeholder="Owner password" autoComplete="off" aria-label="Owner password" required
                  className="h-11 rounded-lg border bg-background px-3 text-center" />
                <button className="h-11 rounded-lg bg-primary font-semibold text-primary-foreground hover:brightness-105" type="submit">Open the Command Center</button>
              </form>
            </> : <p className="text-sm text-muted-foreground">Ask the owner to add you on the Staff page. Your account id is shown on their Players page.</p>}
            {code && WRONG[code] && <p role="alert" className="text-sm font-semibold text-danger">{WRONG[code]}</p>}
          </>}
          {kind === "down" && <p className="text-muted-foreground">The game server didn't answer. Try again in a minute.</p>}
        </CardContent>
      </Card>
    </main>
  );
}

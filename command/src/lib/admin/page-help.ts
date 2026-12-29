// "About this page" text for each Command Center screen (the "?" in the header). Paths are without /command.
export type Help = { title: string; what: string; why?: string; todo?: string };
const H: Record<string, Help> = {
  "/": { title: "Overview", what: "The whole game at a glance: sign-ups, who played today, today's Daily, passes and the server.", why: "Start here every day. Anything red is worth a look.", todo: "Open a card's ? for how each number is worked out." },
  "/activity": { title: "Audience & retention", what: "Daily, weekly and monthly active players, how many come back, and weekly cohorts.", why: "Whether people come back is the most important number in the game." },
  "/players": { title: "Players", what: "Every signed-up account with its team, races, Dailies, Academy lessons and when it was last seen.", todo: "Search by name, handle, email or team; sort any column." },
  "/online": { title: "Online now", what: "Who has the game open right now and which screen they're on, from the game's presence (seen in the last 90 seconds).", why: "Shows whether the game feels alive at this moment." },
  "/path": { title: "New-player path", what: "From signing up to building a team, a first race, the Academy, a first Daily and coming back.", why: "The biggest drop between two steps is where to make the game easier." },
  "/daily": { title: "Daily Grand Prix", what: "Every Daily so far: the venue, how many people and agents raced, and the top three.", why: "The Daily is the game's habit. If it shrinks, players are drifting away." },
  "/league": { title: "Weekly league & prizes", what: "Each week's seven Dailies added up, and the weekly prize pot paid to the top ten people.", why: "Prizes only go to people, never to agents." },
  "/live": { title: "Live races", what: "Ten-team live races that start every few minutes: rooms open now and recent races.", todo: "History is kept since the live service last started." },
  "/academy": { title: "Season & Academy", what: "How far players get through the five Racing Academy lessons and the 25-round season." },
  "/teams": { title: "Teams & race calls", what: "Who makes the calls (Team Principal or Autonomous), engineer voices, races per team and the winningest teams." },
  "/agents": { title: "Teague & player agents", what: "Players linked to Teague on WhatsApp, their own AI agents, and Dailies raced by an agent for an absent player.", why: "Agents keep streaks alive, but they are never counted as people." },
  "/ai": { title: "Team memory & driver brains", what: "Whether the drivers' AI brain, the radio interpreter, the free model and team memory are on, and how many players are remembered." },
  "/revenue": { title: "Anti-Bot Pass & revenue", what: "Pass holders, renewals and what Stripe has recorded, plus weekly prizes paid in credits.", todo: "Refunds and cancellations are made in the Stripe dashboard." },
  "/health": { title: "System health", what: "Every game service on the server, its health check and which data sources answered." },
  "/audit": { title: "Settings & audit", what: "Who opened the Command Center and every staff change, newest first." },
  "/staff": { title: "Staff & access", what: "Who can open the Command Center and with which role.", todo: "The owner adds staff by their account id (shown on the Players page)." },
};
export function helpFor(path: string | null): Help | null {
  const p = (path ?? "/").replace(/\/$/, "") || "/";
  return H[p] ?? null;
}

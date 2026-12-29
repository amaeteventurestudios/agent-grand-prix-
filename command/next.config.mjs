// The Command Center is plain files once built (output: "export"), served by the game's Caddy at /command.
// Nothing of Next.js runs on the server; every number comes from /api/command/* (server/command.mjs).
/** @type {import('next').NextConfig} */
export default {
  output: "export",
  basePath: "/command",
  trailingSlash: true,
  poweredByHeader: false,
  images: { unoptimized: true },
};

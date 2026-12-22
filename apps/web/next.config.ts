import type { NextConfig } from "next";

// ADR-003 rule 3: the browser calls /api/v1/... on the web origin. In local dev this rewrite
// forwards it to the Nest API; hosted, the reverse proxy routes /api/* before it reaches web.
// Default is the "web runs outside Compose" value from Configuration-List.md.
const apiInternalUrl = process.env["CHAINOPS_API_INTERNAL_URL"] ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  // Agent files are lead-owned (ADR-030 r5); stop `next dev` from writing its own AGENTS.md.
  agentRules: false,
  poweredByHeader: false,
  experimental: { agentUpgrade: false },
  // The CSP needs a per-request nonce, so `src/proxy.ts` sets it. `/api/*` is left to the API.
  headers() {
    return Promise.resolve([
      {
        source: "/((?!api/).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ]);
  },
  rewrites() {
    return Promise.resolve([
      { source: "/api/:path*", destination: `${apiInternalUrl}/api/:path*` },
    ]);
  },
};

export default nextConfig;

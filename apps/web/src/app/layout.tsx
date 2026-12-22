import "@fontsource-variable/inter";
import "../styles/tokens.css";
import "../styles/globals.css";
import "../styles/brand-fonts.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { connection } from "next/server";
import { QueryProvider } from "#api/query-provider";

export const metadata: Metadata = {
  title: { default: "ChainOps", template: "%s · ChainOps" },
};

export default async function RootLayout({ children }: { readonly children: ReactNode }) {
  // A nonce only reaches pages rendered per request (Next.js CSP guide).
  await connection();
  return (
    <html lang="en" data-theme="dark">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}

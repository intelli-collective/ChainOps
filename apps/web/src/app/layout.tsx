import "@fontsource-variable/inter";
import "../styles/tokens.css";
import "../styles/globals.css";
import "../styles/brand-fonts.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { QueryProvider } from "#api/query-provider";

export const metadata: Metadata = {
  title: "ChainOps",
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}

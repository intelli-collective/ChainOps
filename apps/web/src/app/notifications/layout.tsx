import type { ReactNode } from "react";
import { AccountShell } from "#shell/account-shell";

export default function NotificationsLayout({ children }: { readonly children: ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}

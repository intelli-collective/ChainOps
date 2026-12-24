import type { Metadata } from "next";
import { NotificationInboxScreen } from "#m5/notifications";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return <NotificationInboxScreen />;
}

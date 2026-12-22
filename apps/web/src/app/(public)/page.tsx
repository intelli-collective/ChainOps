import type { Metadata } from "next";
import { HomePageView } from "#m5/public";

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return <HomePageView />;
}

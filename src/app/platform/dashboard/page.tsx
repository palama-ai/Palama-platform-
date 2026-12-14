import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama API Dashboard Overview", description: "Read about API keys, usage monitoring, and webhook configuration in the Palama API dashboard overview.", path: "/platform/dashboard" });

export default function ApiDashboardOverviewPage() {
  return <Content />;
}

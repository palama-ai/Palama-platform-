import Content from "./Content";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "AI Models on the Palama Platform", description: "Learn how the Palama platform page describes model selection and routing for different tasks.", path: "/platform/models" });

export default function ModelsPage() {
  return <Content />;
}

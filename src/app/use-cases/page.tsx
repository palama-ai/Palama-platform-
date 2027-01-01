import WorkflowDemo from "./WorkflowDemo";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Use Cases — See Palama in Action",
  description: "Try five interactive examples, from checking invoices and fixing tests to organizing tabs, planning team projects and getting ready for guests.",
  path: "/use-cases",
  image: "/brand/desk.webp",
});

export default function UseCasesPage() {
  return <WorkflowDemo />;
}

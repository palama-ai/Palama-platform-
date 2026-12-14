import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import WorkflowDemo from "./WorkflowDemo";
import styles from "./workflow.module.css";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({ title: "Palama Use Cases — From Prompt to Result", description: "Explore four Windows workflows, from reconciling invoices and fixing code to organizing browser tabs and drafting a team update.", path: "/use-cases" });

export default function UseCasesPage() {
  return (
    <div className={styles.page}>
      <header className={styles.intro}>
        <span>Use cases</span>
        <h1>From prompt to result.</h1>
        <p>Follow a task through the apps, files and browser tabs Palama uses to get it done.</p>
      </header>
      <WorkflowDemo />
      <div className={styles.cta}>
        <Link href="/download">Download Palama <ArrowUpRight size={16}/></Link>
        <Link href="/dashboard">Join the waitlist <ArrowUpRight size={16}/></Link>
      </div>
    </div>
  );
}

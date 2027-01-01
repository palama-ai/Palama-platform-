import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { getWaitlistStateForUser } from "@/lib/waitlist";
import AccountLayout from "../_account/Layout";
import { DashboardShell } from "./_components/DashboardShell";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: { index: false, follow: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/auth/login?next=/dashboard");
  const access = getWaitlistStateForUser(user);
  if (!access.approved) redirect("/auth/verify?email=" + encodeURIComponent(user.email || ""));
  const name = user.user_metadata?.full_name;
  const profile = {
    id: user.id, email: user.email || "", isAdmin: access.isAdmin,
    name: typeof name === "string" && name.trim() ? name.trim() : user.email?.split("@")[0] || "Palama",
  };
  return <AccountLayout><DashboardShell key={profile.id} profile={profile}>{children}</DashboardShell></AccountLayout>;
}

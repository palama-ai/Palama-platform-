import { redirect } from "next/navigation";
import { isSafeNextPath } from "@/lib/security";

// Keep login links sent before open registration working.
export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const path = isSafeNextPath(typeof next === "string" ? next : null);
  redirect(path.startsWith("/onboarding") ? "/dashboard" : path);
}

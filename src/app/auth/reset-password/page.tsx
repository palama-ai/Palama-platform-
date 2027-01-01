import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import ResetPassword from "./ResetPassword";

export default async function ResetPasswordPage() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/auth/forgot-password?expired=1");
  return <ResetPassword accountId={user.id} email={user.email} />;
}

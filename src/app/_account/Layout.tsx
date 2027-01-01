import { cookies, headers } from "next/headers";
import { preferredLanguage, languageCookie } from "@/lib/locales";
import { AccountLocale } from "./locale";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const lang = preferredLanguage((await cookies()).get(languageCookie)?.value, (await headers()).get("accept-language"));
  return <AccountLocale initial={lang}>{children}</AccountLocale>;
}

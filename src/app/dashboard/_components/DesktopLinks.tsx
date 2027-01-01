import Link from "next/link";
import { Download, Laptop } from "lucide-react";
import { useLabels } from "@/app/_account/locale";
import { localized } from "@/lib/locales";
import { copy } from "./copy";
import { useResource } from "./useResource";
import s from "./dashboard.module.css";

export default function DesktopLinks() {
  const { lang, t } = useLabels(copy);
  const { data } = useResource<{ version?: string }>("/api/releases/latest");
  return <div className={s.actions}>
    <Link href="/auth/desktop" className={s.primary}><Laptop size={18}/>{t("connect")}</Link>
    <Link href={localized(lang, "/download")} className={s.secondary}><Download size={17}/>{t("download")}
      {data?.version && <small dir="ltr">{data.version}</small>}
    </Link>
  </div>;
}

"use client";

import { useLabels } from "@/app/_account/locale";
import { copy } from "../_components/copy";
import Devices from "../_components/Devices";
import DesktopLinks from "../_components/DesktopLinks";
import s from "../_components/dashboard.module.css";

export default function DevicesPage() {
  const { t } = useLabels(copy);
  return <>
    <div className={s.row}>
      <div><h1>{t("devices")}</h1><p className={s.muted}>{t("deviceIntro")}</p></div>
      <DesktopLinks/>
    </div>
    <Devices detailed/>
  </>;
}

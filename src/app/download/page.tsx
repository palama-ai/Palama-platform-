import DownloadClient from "./DownloadClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Download Palama Co-Worker for Windows",
  description: "Get Palama Co-Worker from the Microsoft Store and use an AI assistant across your Windows apps, browser, files, and terminal.",
  path: "/download",
});

export default function DownloadPage() {
  return <DownloadClient />;
}

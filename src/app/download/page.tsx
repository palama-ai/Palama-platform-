import DownloadClient from "./DownloadClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Download Palama Co-Worker for Windows",
  description: "Get Palama Co-Worker from the Microsoft Store and use an AI assistant across your Windows apps, browser, files, and terminal.",
  path: "/download",
});

export default function DownloadPage() {
  const app = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "@id": "https://www.palamalab.com/download#co-worker",
    name: "Palama Co-Worker",
    url: "https://www.palamalab.com/download",
    operatingSystem: "Windows 10, Windows 11",
    applicationCategory: "ProductivityApplication",
    publisher: { "@id": "https://www.palamalab.com/#organization" },
    offers: {
      "@type": "Offer",
      name: "Palama Access",
      price: 0,
      priceCurrency: "USD",
      url: "https://www.palamalab.com/pricing",
    },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(app) }} />
      <DownloadClient />
    </>
  );
}

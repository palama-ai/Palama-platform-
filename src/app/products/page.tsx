import ProductsClient from "./ProductsClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Products — Co-Worker, Browser and Milo",
  description: "Explore Palama Co-Worker for Windows, Palama Browser for web research, and Milo, a personal assistant in development.",
  path: "/products",
  image: "/browser/screenshot-assistant-markdown.png",
  openGraphTitle: "Explore Palama Co-Worker, Palama Browser and Milo",
});

export default function ProductsPage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Palama software products",
    itemListElement: [
      {
        "@type": "SoftwareApplication",
        position: 1,
        name: "Palama Co-Worker",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Windows",
        "@id": "https://www.palamalab.com/download#co-worker",
        url: "https://www.palamalab.com/download",
        installUrl: "https://apps.microsoft.com/detail/9PM0544GVWM6",
        publisher: { "@id": "https://www.palamalab.com/#organization" },
      },
      {
        "@type": "SoftwareApplication",
        position: 2,
        name: "Palama Browser",
        applicationCategory: "BrowserApplication",
        operatingSystem: "Windows",
        url: "https://www.palamalab.com/browser",
        publisher: { "@id": "https://www.palamalab.com/#organization" },
      },
      {
        "@type": "SoftwareApplication",
        position: 3,
        name: "Milo",
        applicationCategory: "ProductivityApplication",
        url: "https://www.palamalab.com/milo",
        publisher: { "@id": "https://www.palamalab.com/#organization" },
      },
    ].map(({ position, ...item }) => ({ "@type": "ListItem", position, item })),
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <ProductsClient />
  </>;
}

import ProductsClient from "./ProductsClient";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Palama Products — Co-Worker and Browser",
  description: "Explore Palama Co-Worker, an AI desktop assistant for Windows, and Palama Browser, a browser with an integrated AI assistant.",
  path: "/products",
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
        url: "https://apps.microsoft.com/detail/9PM0544GVWM6",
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
    ],
  };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    <ProductsClient />
  </>;
}

import Company from "./Company";
import { sitePageMetadata } from "@/lib/site-metadata";

export const metadata = sitePageMetadata({
  title: "Company Overview — PalamaLab & Palama",
  description:
    "Meet PalamaLab, the Moroccan team building Palama Co-Worker, Palama Browser and Milo for everyday tasks.",
  path: "/company",
  image: "/brand/marrakech.webp",
});

export default function CompanyPage() {
  return <Company />;
}

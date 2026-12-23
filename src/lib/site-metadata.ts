import { alternatives } from "./locales";
import type { Metadata } from "next";

const SITE_NAME = "PalamaLab";
const DEFAULT_IMAGE = "/logo.png";

export function sitePageMetadata({
  title,
  description,
  path,
  image = DEFAULT_IMAGE,
  openGraphTitle,
  type = "website",
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
  openGraphTitle?: string;
  type?: "website" | "article";
}): Metadata {
  const socialTitle = openGraphTitle ?? `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path, languages: alternatives(path) },
    openGraph: {
      type,
      siteName: SITE_NAME,
      url: path,
      title: socialTitle,
      description,
      images: [{ url: image, alt: `${title} — ${SITE_NAME}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}

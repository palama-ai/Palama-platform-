import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter } from "next/font/google";
import "./globals.css";
import Navigation from "./components/ui/Navigation";
import Footer from "./components/ui/Footer";
import CommandPalette from "./components/ui/CommandPalette";
import ActionField from "./components/ui/ActionField";
import { ScrollToTop } from "./components/ui/scroll-to-top";
import RouteBreadcrumbs from "./components/seo/RouteBreadcrumbs";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-geist-sans",
});

const GTM_ID = "GTM-PDV35CRH";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.palamalab.com"),
  title: {
    default: "PalamaLab | AI software for desktop and browser workflows",
    template: "%s | PalamaLab",
  },
  description: "PalamaLab builds Palama, AI software for desktop and browser workflow automation on Windows.",
  applicationName: "Palama",
  openGraph: {
    type: "website",
    siteName: "PalamaLab",
    title: "PalamaLab | AI software for desktop and browser workflows",
    description: "Meet Palama Co-Worker and Palama Browser, AI tools for completing work across Windows apps and the web.",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "PalamaLab" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "PalamaLab | AI software for desktop and browser workflows",
    description: "AI tools for desktop and browser workflow automation on Windows.",
    images: ["/logo.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <head>
        <Script
          id="google-tag-manager"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-black text-white" style={{ background: "#000", color: "#fff", margin: 0 }}>
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([
          {
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": "https://www.palamalab.com/#organization",
            name: "PalamaLab",
            url: "https://www.palamalab.com",
            logo: "https://www.palamalab.com/logo.png",
            email: "office@palamalab.com",
            brand: { "@type": "Brand", name: "Palama" },
          },
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": "https://www.palamalab.com/#website",
            name: "PalamaLab",
            url: "https://www.palamalab.com",
            publisher: { "@id": "https://www.palamalab.com/#organization" },
            inLanguage: ["en", "ar", "es", "zh-Hans", "ja"],
          },
        ]).replace(/</g, "\\u003c") }} />
        <ScrollToTop />
        <ActionField />
        <CommandPalette />
        <Navigation />
        <main style={{ flex: 1, position: "relative", zIndex: 10 }}>
          <RouteBreadcrumbs />
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}

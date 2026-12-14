import type { Metadata } from "next";
import "./globals.css";

import { SITE_URL } from "@/lib/site";
import GoogleAnalytics from "@/components/analytics/GoogleAnalytics";
const TITLE = "DGG NexusHub | Hire Verified Tech Talent in Nigeria";
const DESCRIPTION =
  "DGG NexusHub connects Nigerian startups and business owners with verified tech talent trained at DGG Academy and admitted only after scoring 80% or above.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "DGG NexusHub",
  // No canonical here: child pages would inherit it and all point at the home page.
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "DGG NexusHub",
    title: TITLE,
    description: DESCRIPTION,
    locale: "en_NG",
    // Square logo for now; swap for a 1200x630 banner and use card "summary_large_image".
    images: [{ url: "/dgg-logo.png", width: 132, height: 132, alt: "DGG NexusHub logo" }],
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/dgg-logo.png"],
  },
};

const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "DGG NexusHub",
  url: SITE_URL,
  logo: `${SITE_URL}/dgg-logo.png`,
  description: DESCRIPTION,
  areaServed: "NG",
  parentOrganization: {
    "@type": "Organization",
    name: "D-Global Growthfield Limited",
    url: "https://dglobalgrowthfield.com",
  },
  sameAs: ["https://dglobalgrowthfield.com", "https://learning.dglobalgrowthfield.com"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body
        className="min-h-full flex flex-col justify-between selection:bg-[#f2b42c] selection:text-[#512d7c] antialiased"
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(organizationJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        {children}
        <GoogleAnalytics />
      </body>
    </html>
  );
}

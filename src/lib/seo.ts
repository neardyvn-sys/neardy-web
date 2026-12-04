import type { Metadata } from "next";

/** Production origin — used for canonical, OG, sitemap */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://neardy.vn";

export const SITE_NAME = "Neardy";

export const DEFAULT_TITLE = "Neardy — Tìm quanh đây, tìm quanh đây giao lưu";

export const DEFAULT_DESCRIPTION =
  "Neardy giúp bạn tìm quanh đây những người gần bạn để kết nối và giao lưu. Ứng dụng tìm quanh đây giao lưu theo vị trí GPS: nhắn tin, kết bạn, hẹn hò gần bạn.";

/** Primary + long-tail keywords (có dấu + không dấu) */
export const SEO_KEYWORDS = [
  "tìm quanh đây",
  "tim quanh day",
  "tìm quanh đây giao lưu",
  "tim quanh day giao luu",
  "tìm người quanh đây",
  "tim nguoi quanh day",
  "giao lưu quanh đây",
  "giao luu quanh day",
  "app tìm quanh đây",
  "ứng dụng tìm người gần đây",
  "kết bạn quanh đây",
  "hẹn hò quanh đây",
  "Neardy",
  "neardy.vn",
];

export function absoluteUrl(path = "/"): string {
  const base = SITE_URL.replace(/\/$/, "");
  if (!path || path === "/") return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function buildMetadata(opts?: {
  title?: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
}): Metadata {
  const title = opts?.title ?? DEFAULT_TITLE;
  const description = opts?.description ?? DEFAULT_DESCRIPTION;
  const url = absoluteUrl(opts?.path ?? "/");

  return {
    title,
    description,
    keywords: SEO_KEYWORDS,
    applicationName: SITE_NAME,
    authors: [{ name: SITE_NAME, url: SITE_URL }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "social",
    metadataBase: new URL(SITE_URL),
    alternates: {
      canonical: url,
      languages: {
        "vi-VN": url,
        vi: url,
      },
    },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      url,
      siteName: SITE_NAME,
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    robots: opts?.noIndex
      ? { index: false, follow: false }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}

export function homeJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: DEFAULT_DESCRIPTION,
        inLanguage: "vi-VN",
      },
      {
        "@type": "WebApplication",
        "@id": `${SITE_URL}/#app`,
        name: SITE_NAME,
        url: SITE_URL,
        applicationCategory: "SocialNetworkingApplication",
        operatingSystem: "Web",
        inLanguage: "vi-VN",
        description: DEFAULT_DESCRIPTION,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "VND",
        },
        keywords: SEO_KEYWORDS.join(", "),
      },
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: absoluteUrl("/icon.svg"),
      },
    ],
  };
}

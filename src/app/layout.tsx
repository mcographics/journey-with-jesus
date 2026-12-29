import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { socialPreview } from "@/lib/share";
import "./globals.css";
import "./media-studio.css";
import "./studio-login.css";
import "./editorial-pages.css";
import "./character-cards.css";
import "./kerygma-pages.css";
import "./blog.css";
import "./accessibility.css";
import "./scripture.css";
import "./premium-theme.css";
import "./desktop-utility-drawer.css";
import "./newsletter.css";
import "./share.css";

const siteUrl = "https://kerygmapath.com/";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Kerygma Path | Christian Animation & Gospel Stories",
    template: "Kerygma Path | %s",
  },
  description: "Kerygma Path shares Journey with Jesus, Eric Oberhausen’s personal Christian animation passion project dedicated to glorifying Jesus Christ and sharing the Gospel.",
  applicationName: "Kerygma Path",
  openGraph: {
    type: "website",
    siteName: "Kerygma Path",
    title: "Kerygma Path | Christian Animation & Gospel Stories",
    description: "Christian animation, AI-assisted Gospel storytelling, and Journey with Jesus—a Scripture-rooted project about the life of Jesus Christ.",
    url: siteUrl,
    images: [socialPreview],
  },
  twitter: {
    card: "summary_large_image",
    images: [socialPreview],
    title: "Kerygma Path | Christian Animation & Gospel Stories",
    description: "Explore Christian animation, the Gospel, and Journey with Jesus at Kerygma Path.",
  },
};

export const viewport: Viewport = {
  themeColor: "#08172a",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const websiteStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        name: "Kerygma Path",
        url: siteUrl,
        description: "Christian animation and AI-assisted Gospel storytelling rooted in Scripture.",
        creator: { "@id": `${siteUrl}#creator` },
        sameAs: ["https://www.facebook.com/KerygmaPath", "https://www.youtube.com/@KerygmaPath", "https://bsky.app/profile/kerygmapath.bsky.social"],
      },
      {
        "@type": "Person",
        "@id": `${siteUrl}#creator`,
        name: "Eric Oberhausen",
        description: "Creator of Journey with Jesus, a personal Christian animation passion project.",
      },
    ],
  };

  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <meta name="impact-site-verification" value="051141ba-9cb8-44fb-947f-62b50a07b636" />
      </head>
      <body>
        <svg
          aria-hidden="true"
          className="image-filter-definitions"
          focusable="false"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <filter
              id="site-image-unsharp-mask-08"
              colorInterpolationFilters="sRGB"
              x="-10%"
              y="-10%"
              width="120%"
              height="120%"
            >
              <feGaussianBlur
                in="SourceGraphic"
                result="softened"
                stdDeviation="0.8"
                edgeMode="duplicate"
              />
              <feComposite
                in="SourceGraphic"
                in2="softened"
                operator="arithmetic"
                k1="0"
                k2="1.8"
                k3="-0.8"
                k4="0"
              />
            </filter>
          </defs>
        </svg>
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => {
              try {
                const savedMode = localStorage.getItem("journey-with-jesus-theme-mode");
                const mode = savedMode === "light" || savedMode === "dark" ? savedMode : "auto";
                const hour = new Date().getHours();
                const theme = mode === "auto" ? (hour >= 7 && hour < 19 ? "light" : "dark") : mode;
                document.documentElement.dataset.themeMode = mode;
                document.documentElement.dataset.theme = theme;
                document.querySelector('meta[name="theme-color"]')?.setAttribute(
                  "content",
                  theme === "light" ? "#f2f5f9" : "#08172a",
                );
                const savedAccessibility = localStorage.getItem("journey-with-jesus-accessibility");
                const accessibility = savedAccessibility ? JSON.parse(savedAccessibility) : {};
                const brightness = Number.isFinite(accessibility.brightness)
                  ? Math.max(70, Math.min(100, Math.round(accessibility.brightness / 5) * 5))
                  : 100;
                const reduceMotion = typeof accessibility.reduceMotion === "boolean"
                  ? accessibility.reduceMotion
                  : window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                const root = document.documentElement;
                root.dataset.accessibilityBrightness = String(brightness);
                root.dataset.accessibilityTextSize = ["large", "largest"].includes(accessibility.textSize) ? accessibility.textSize : "default";
                root.dataset.accessibilityLineSpacing = String(accessibility.relaxedLineSpacing === true);
                root.dataset.accessibilityUnderlineLinks = String(accessibility.underlineLinks === true);
                root.dataset.accessibilityContrast = accessibility.highContrast === true ? "high" : "standard";
                const colorVisionModes = ["standard", "protanopia", "deuteranopia", "tritanopia", "monochromacy"];
                const colorVisionMode = colorVisionModes.includes(accessibility.colorVisionMode)
                  ? accessibility.colorVisionMode
                  : accessibility.colorVisionFriendly === true ? "deuteranopia" : "standard";
                root.dataset.accessibilityColorVision = colorVisionMode;
                root.dataset.accessibilityEnhancedFocus = String(accessibility.enhancedFocus === true);
                root.dataset.accessibilityReduceMotion = String(reduceMotion);
                root.style.setProperty("--light-mode-overlay-opacity", "0");
                root.style.setProperty("--light-surface-mix", String(((100 - brightness) / 30) * 45) + "%");
              } catch {}
            })();`,
          }}
        />
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SiteHeader />
        {children}
        <SiteFooter />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteStructuredData) }}
        />
      </body>
    </html>
  );
}

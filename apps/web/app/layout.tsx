import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { buildPageMetadata, siteMetadataBase } from "../lib/seo";
import "./globals.css";

const iranSans = localFont({
  src: [
    {
      path: "./fonts/IRANSansWeb_UltraLight.woff2",
      weight: "200",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb_Light.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb_Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb_Medium.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb_Bold.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb_Bold.woff2",
      weight: "800",
      style: "normal",
    },
    {
      path: "./fonts/IRANSansWeb_Black.woff2",
      weight: "900",
      style: "normal",
    },
  ],
  variable: "--font-iransans",
  display: "swap",
  preload: true,
  fallback: ["Tahoma", "Arial", "sans-serif"],
});

/**
 * Brand wordmark / Latin display — self-hosted so production does not depend
 * on fonts.googleapis.com (blocked or unavailable on many IR servers).
 */
const orbitron = localFont({
  src: [
    { path: "./fonts/Orbitron-500.woff2", weight: "500", style: "normal" },
    { path: "./fonts/Orbitron-600.woff2", weight: "600", style: "normal" },
    { path: "./fonts/Orbitron-700.woff2", weight: "700", style: "normal" },
    { path: "./fonts/Orbitron-800.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-dx-brand",
  display: "swap",
  preload: true,
  fallback: ["Orbitron", "sans-serif"],
});

const plusJakarta = localFont({
  src: [
    {
      path: "./fonts/PlusJakartaSans-500.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/PlusJakartaSans-600.woff2",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/PlusJakartaSans-700.woff2",
      weight: "700",
      style: "normal",
    },
    {
      path: "./fonts/PlusJakartaSans-800.woff2",
      weight: "800",
      style: "normal",
    },
  ],
  variable: "--font-plus-jakarta",
  display: "swap",
  preload: false,
  fallback: ["Plus Jakarta Sans", "Tahoma", "sans-serif"],
});

/** Code + tech kickers / overlines — self-hosted. */
const jetbrainsMono = localFont({
  src: [
    {
      path: "./fonts/JetBrainsMono-400.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/JetBrainsMono-500.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-jetbrains",
  display: "swap",
  preload: false,
  fallback: ["JetBrains Mono", "ui-monospace", "monospace"],
});

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: siteMetadataBase.title,
    description: siteMetadataBase.description,
    path: "/",
  }),
  title: {
    default: siteMetadataBase.title,
    template: "%s | DXCode",
  },
};

const persianStack =
  "var(--font-iransans), IRANSans, IRANSansWeb, Tahoma, sans-serif";
const brandStack =
  "var(--font-dx-brand), Orbitron, var(--font-plus-jakarta), sans-serif";
const latinStack =
  "var(--font-plus-jakarta), Plus Jakarta Sans, var(--font-iransans), Tahoma, sans-serif";
const techStack =
  "var(--font-jetbrains), JetBrains Mono, ui-monospace, monospace";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fa"
      dir="rtl"
      data-theme="dark"
      className={`${iranSans.variable} ${iranSans.className} ${orbitron.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        style={
          {
            "--zharfa-font-persian": persianStack,
            "--zharfa-font-latin": latinStack,
            "--zharfa-font-code": techStack,
            "--dx-font-brand": brandStack,
            "--dx-font-tech": techStack,
          } as React.CSSProperties
        }
      >
        <Script id="zharfa-theme-init" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem("zharfa-theme");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);return;}var prefersLight=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches;document.documentElement.setAttribute("data-theme",prefersLight?"light":"dark");}catch(e){}})();`}
        </Script>
        {children}
      </body>
    </html>
  );
}

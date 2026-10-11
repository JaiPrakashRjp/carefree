import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import "./landing.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

const DESCRIPTION =
  "ParentVox checks on your elderly parents every day on WhatsApp, in their own language (Telugu, Hindi, Tamil and 8 more). Medicine reminders on time, a daily update for you, and alerts to family when something is wrong.";

export const metadata: Metadata = {
  // Search results and link previews always point at the public site, even when a page is opened on dev./prod.
  metadataBase: new URL("https://parentvox.in"),
  title: {
    default: "ParentVox: daily WhatsApp check-ins and medicine reminders for elderly parents",
    template: "%s",
  },
  description: DESCRIPTION,
  applicationName: "ParentVox",
  keywords: [
    "ParentVox", "elderly parents care", "parents living alone", "medicine reminder WhatsApp",
    "daily check-in for parents", "senior care India", "NRI parents care", "elder care app India",
  ],
  openGraph: {
    type: "website",
    url: "https://parentvox.in",
    siteName: "ParentVox",
    title: "ParentVox: your parents, cared for every single day",
    description: DESCRIPTION,
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "ParentVox: your parents, cared for every single day",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={dmSans.variable}>
      <body>{children}</body>
    </html>
  );
}

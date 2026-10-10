import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import "./landing.css";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

export const metadata: Metadata = {
  title: "ParentVox: daily care for parents living alone",
  description:
    "An AI companion that checks on your parents every day on WhatsApp, in their language, and alerts you when something is wrong.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={dmSans.variable}>
      <body>{children}</body>
    </html>
  );
}

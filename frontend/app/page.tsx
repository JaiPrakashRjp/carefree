import type { Metadata } from "next";
import { FinalCta, Faq, SiteFooter } from "@/components/landing/Closing";
import { Hero } from "@/components/landing/Hero";
import { NavBar } from "@/components/landing/NavBar";
import { Manifesto } from "@/components/landing/Manifesto";
import { Features, HowItWorks, LanguageMarquee, Safety } from "@/components/landing/Sections";
import { Story } from "@/components/landing/Story";
import "./tailwind.css";

// The one page search engines should list, whichever address it was opened on.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Tells Google who we are (name, logo, contact, LinkedIn) for the search result and knowledge panel.
const ORGANIZATION = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "ParentVox",
  url: "https://parentvox.in",
  logo: "https://parentvox.in/brand/parentvox-logo.png",
  email: "haricharan@parentvox.in",
  sameAs: ["https://www.linkedin.com/in/parentvox/", "https://www.instagram.com/parentvox.in/"],
  description:
    "Daily WhatsApp check-ins, medicine reminders and family alerts for elderly parents, in 11 Indian languages.",
};

export default function Home() {
  return (
    <div className="pv min-h-screen overflow-x-clip antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION) }} />
      <NavBar />
      <main>
        <Hero />
        <LanguageMarquee />
        <Manifesto />
        <HowItWorks />
        <Story />
        <Features />
        <Safety />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

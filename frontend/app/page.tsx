import type { Metadata } from "next";
import { Bento } from "@/components/landing/Bento";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LanguageMarquee } from "@/components/landing/LanguageMarquee";
import { DayTimeline, Faq, FinalCta, ForBoth, SafetyBand, SiteFooter } from "@/components/landing/LowerSections";
import { NavBar } from "@/components/landing/NavBar";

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
  sameAs: ["https://www.linkedin.com/in/parentvox/"],
  description:
    "Daily WhatsApp check-ins, medicine reminders and family alerts for elderly parents, in 11 Indian languages.",
};

export default function Home() {
  return (
    <div className="lp">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION) }} />
      <NavBar />
      <main>
        <Hero />
        <LanguageMarquee />
        <HowItWorks />
        <Bento />
        <DayTimeline />
        <ForBoth />
        <SafetyBand />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}

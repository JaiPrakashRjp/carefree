import { Bento } from "@/components/landing/Bento";
import { Hero } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { LanguageMarquee } from "@/components/landing/LanguageMarquee";
import { DayTimeline, Faq, FinalCta, ForBoth, SafetyBand, SiteFooter } from "@/components/landing/LowerSections";
import { NavBar } from "@/components/landing/NavBar";

export default function Home() {
  return (
    <div className="lp">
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

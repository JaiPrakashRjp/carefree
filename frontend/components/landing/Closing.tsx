"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ArrowUpRight, Instagram, Linkedin, Mail } from "lucide-react";
import Image from "next/image";
import { useRef } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/shadcn/accordion";
import { Button } from "@/components/shadcn/button";
import { appHref } from "@/lib/appUrl";
import { LANGUAGES } from "@/lib/constants";
import { CONTACT_EMAIL, Container, Eyebrow, INSTAGRAM_URL, LINKEDIN_URL, PRIVACY_URL, Reveal, TERMS_URL } from "./shared";

const EASE = [0.22, 1, 0.36, 1] as const;

// ── FAQ ──────────────────────────────────────────────────────────────────

const FAQ = [
  ["Does my parent need a smartphone?", "They need WhatsApp on their phone. They only listen to voice notes and tap a button or reply by voice. No typing, no new app."],
  ["How do medicine reminders work?", "You enter each medicine with the exact time(s) your parent takes it. They get a reminder at each time with Taken / Not yet buttons. If it isn't marked as taken, we remind twice more, 10 minutes apart. If it's still not taken, you get an alert."],
  ["We live in different countries. Will messages come at the right time?", "Yes. Your parent's messages follow their time zone, and your daily summary follows yours. Pick the country with each phone number and we handle the rest."],
  ["What happens if they don't reply?", "If there is no reply a few hours after the good-morning message, we alert you so you can call them."],
  ["Is ParentVox a medical or emergency service?", "No. ParentVox is a daily companion and check-in service. It does not give medical advice, and alerts depend on WhatsApp and network availability. In any emergency, always call 112 first."],
  ["Which languages are supported?", `${LANGUAGES.join(", ")}. Every voice note and reply comes in your parent's chosen language.`],
  ["Does my parent have to agree?", "Yes. We ask your parent for permission on WhatsApp before any daily message, and they can reply STOP at any time. Emergency contacts accept before we ever message them."],
  ["Can I change medicines and times later?", "Yes. Log in to your family dashboard to change the good-morning time, medicines and their times, your summary time and your emergency contacts."],
  ["Can I add both my parents?", "Yes. Each parent gets their own check-ins and reminders, and you see both in one account."],
  ["How much does it cost?", "You can start free for 2 weeks. No payment details are needed to sign up."],
];

export function Faq() {
  return (
    <section id="faq" className="scroll-mt-24 py-16 sm:py-32">
      <Container className="grid gap-8 sm:gap-12 lg:grid-cols-[0.8fr_1.2fr]">
        <Reveal>
          <div className="lg:sticky lg:top-32">
            <Eyebrow>FAQ</Eyebrow>
            <h2 className="mt-4 text-[32px] font-bold leading-[1.05] tracking-tight sm:text-5xl">Questions families ask</h2>
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">Can&apos;t find your answer? We&apos;re happy to help.</p>
            <Button asChild variant="outline" className="mt-6 rounded-full bg-white">
              <a href={`mailto:${CONTACT_EMAIL}`}><Mail /> {CONTACT_EMAIL}</a>
            </Button>
          </div>
        </Reveal>
        <Reveal delay={0.1}>
          <Accordion type="single" collapsible className="space-y-3">
            {FAQ.map(([q, a], i) => (
              <AccordionItem
                key={q}
                value={`q${i}`}
                className="rounded-2xl border border-border/80 bg-white px-6 transition-shadow last:border-b data-[state=open]:shadow-lg data-[state=open]:shadow-black/5"
              >
                <AccordionTrigger className="py-5 text-base font-semibold hover:no-underline">{q}</AccordionTrigger>
                <AccordionContent className="pb-5 text-base leading-relaxed text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Reveal>
      </Container>
    </section>
  );
}

// ── Final call to action: grows to full width as it scrolls in ────────────

const TOASTS = [
  { icon: "✅", title: "Amma took her 9 PM medicine", sub: "Metformin · 1 tablet" },
  { icon: "📋", title: "Today's update is ready", sub: "Mood: cheerful · Slept well" },
  { icon: "🌅", title: "Good morning sent to Amma", sub: "9:00 AM · in Telugu" },
];

export function FinalCta() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1]);
  const radius = useTransform(scrollYProgress, [0, 1], [64, 32]);

  return (
    <section className="px-3 py-8 sm:px-4 sm:py-16">
      <motion.div
        ref={ref}
        style={{ scale, borderRadius: radius }}
        className="relative mx-auto max-w-7xl overflow-hidden bg-primary px-6 py-14 text-white sm:px-16 sm:py-28"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="pv-aurora absolute -bottom-40 -left-20 size-[32rem] rounded-full bg-brand/40 blur-3xl" />
          <div className="pv-aurora absolute -right-20 -top-32 size-96 rounded-full bg-saffron/20 blur-3xl [animation-delay:-5s]" />
          <div className="pv-grain absolute inset-0 opacity-[0.06] mix-blend-overlay" />
        </div>
        <div className="relative grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            <h2 className="text-4xl font-bold leading-[1.02] tracking-[-0.03em] sm:text-6xl lg:text-7xl">
              Start caring from{" "}
              <span className="bg-gradient-to-r from-[#8fd694] to-saffron bg-clip-text text-transparent">wherever you are.</span>
            </h2>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/70">
              Five minutes to set up. Once your parent says yes, their first good-morning message arrives the next day.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" className="group h-13 rounded-full bg-white px-8 text-base text-primary hover:bg-cream">
                <a href={appHref("/signup")}>Start free for 2 weeks <ArrowRight className="transition-transform group-hover:translate-x-1" /></a>
              </Button>
              <Button asChild size="lg" variant="ghost" className="h-13 rounded-full border border-white/20 px-8 text-base text-white hover:bg-white/10 hover:text-white">
                <a href={appHref("/login")}>Log in</a>
              </Button>
            </div>
          </div>
          <div className="hidden space-y-3 sm:block" aria-hidden>
            {TOASTS.map((t, i) => (
              <motion.div
                key={t.title}
                initial={{ opacity: 0, x: 60, scale: 0.95 }}
                whileInView={{ opacity: 1, x: 0, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 + i * 0.3, duration: 0.8, ease: EASE }}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3.5 backdrop-blur"
                style={{ marginLeft: `${i * 20}px` }}
              >
                <span className="text-xl">{t.icon}</span>
                <div className="leading-tight">
                  <p className="text-sm font-semibold">{t.title}</p>
                  <p className="text-xs text-white/60">{t.sub}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}

// ── Footer ───────────────────────────────────────────────────────────────

function FooterCol({ title, links, className }: { title: string; links: [string, string, boolean?][]; className?: string }) {
  return (
    <div className={className}>
      <p className="text-sm font-semibold text-white">{title}</p>
      <ul className="mt-4 space-y-3 text-sm text-white/55">
        {links.map(([label, href, external]) => (
          <li key={label}>
            <a href={href} className="inline-flex items-center gap-1 transition-colors hover:text-white" {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              {label}
              {external && <ArrowUpRight className="size-3.5" />}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const wordY = useTransform(scrollYProgress, [0, 1], ["40%", "0%"]);

  return (
    <footer ref={ref} className="relative mt-10 overflow-hidden bg-forest text-white">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="pv-aurora absolute -right-40 -top-40 size-[36rem] rounded-full bg-[radial-gradient(circle,rgba(58,138,63,0.35),transparent_60%)]" />
        <div className="pv-grain absolute inset-0 opacity-[0.06] mix-blend-overlay" />
      </div>
      <Container className="relative pt-14 sm:pt-20">
        <div className="flex flex-col justify-between gap-6 border-b border-white/10 pb-10 sm:gap-8 sm:pb-14 md:flex-row md:items-end">
          <p className="max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Care for your parents, <span className="text-[#8fd694]">always.</span>
          </p>
          <Button asChild size="lg" className="group h-12 w-fit rounded-full bg-white px-7 text-primary hover:bg-cream">
            <a href={appHref("/signup")}>Sign up a parent <ArrowRight className="transition-transform group-hover:translate-x-1" /></a>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-10 sm:py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-12">
          <div className="col-span-2 md:col-span-1">
            <a href="/" aria-label="ParentVox home" className="inline-flex items-center gap-2.5 text-xl font-bold">
              <Image src="/brand/parentvox-mark-light.png" alt="" width={36} height={36} className="size-9" />
              ParentVox
            </a>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/55">
              Daily WhatsApp check-ins for parents living alone, in their own language.
            </p>
            <div className="mt-5 flex gap-2.5">
              {([
                [LINKEDIN_URL, "ParentVox on LinkedIn", Linkedin],
                [INSTAGRAM_URL, "ParentVox on Instagram", Instagram],
              ] as const).map(([href, label, Icon]) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-grid size-10 place-items-center rounded-full border border-white/15 text-white/80 transition-colors hover:bg-white hover:text-primary"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
          </div>
          <FooterCol title="Product" links={[["How it works", "#how"], ["Features", "#features"], ["Safety", "#safety"], ["FAQ", "#faq"]]} />
          <FooterCol title="Account" links={[["Sign up a parent", appHref("/signup")], ["Log in", appHref("/login")]]} />
          <FooterCol
            className="col-span-2 md:col-span-1"
            title="Company"
            links={[[CONTACT_EMAIL, `mailto:${CONTACT_EMAIL}`], ["LinkedIn", LINKEDIN_URL, true], ["Instagram", INSTAGRAM_URL, true], ["Privacy policy", PRIVACY_URL], ["Terms of service", TERMS_URL]]}
          />
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 py-6 text-sm text-white/45 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} ParentVox</span>
          <span>Not a medical or emergency service. In an emergency, call 112.</span>
        </div>
      </Container>

      <div className="relative overflow-hidden" aria-hidden>
        <motion.p
          style={{ y: wordY }}
          className="select-none whitespace-nowrap bg-gradient-to-b from-white/20 to-white/0 bg-clip-text text-center text-[21vw] font-bold leading-[0.8] tracking-[-0.05em] text-transparent"
        >
          ParentVox
        </motion.p>
      </div>
    </footer>
  );
}

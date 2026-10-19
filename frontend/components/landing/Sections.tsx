"use client";

import { animate, motion, type MotionValue, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";
import {
  BellRing, Brain, CalendarClock, ClipboardList, Globe2, HeartHandshake, LayoutDashboard, Lock, Mic, Pill, ShieldCheck,
  UserCheck,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LANGUAGE_NATIVE, LANGUAGES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Container, Reveal, SectionHeading, Wave } from "./shared";

const EASE = [0.22, 1, 0.36, 1] as const;

// ── Languages: two rows sliding in opposite directions ───────────────────

function LangRow({ reverse = false }: { reverse?: boolean }) {
  const list = reverse ? [...LANGUAGES].reverse() : LANGUAGES;
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
      <div className={cn("flex w-max gap-4", reverse ? "pv-marquee-rev" : "pv-marquee")} aria-hidden>
        {[...list, ...list].map((l, i) => (
          <span
            key={i}
            className={cn(
              "flex items-baseline gap-2.5 whitespace-nowrap rounded-full border px-6 py-3",
              reverse ? "border-border bg-white" : "border-transparent bg-primary text-white",
            )}
          >
            <span className="text-2xl font-semibold">{LANGUAGE_NATIVE[l] ?? l}</span>
            {LANGUAGE_NATIVE[l] !== l && <span className={cn("text-sm", reverse ? "text-muted-foreground" : "text-white/60")}>{l}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LanguageMarquee() {
  return (
    <section className="space-y-4 py-10" aria-label={`Available in ${LANGUAGES.join(", ")}`}>
      <p className="mb-8 text-center text-xs font-semibold uppercase tracking-[0.22em] text-muted-foreground">
        Speaks your parent&apos;s language
      </p>
      <LangRow />
      <LangRow reverse />
    </section>
  );
}

// ── How it works: a line draws itself through the steps as you scroll ────

const STEPS = [
  {
    icon: ClipboardList,
    title: "Set up in 5 minutes",
    text: "Tell us your parent's language, their medicines with the exact times, and who to call in an emergency.",
    chip: "Dolo 650 · 8:00 AM & 9:00 PM",
  },
  {
    icon: HeartHandshake,
    title: "Your parent says yes",
    text: "We ask your parent for permission on WhatsApp. One tap on Yes and they're in. Emergency contacts accept too.",
    chip: "✅ Yes, message me daily",
  },
  {
    icon: CalendarClock,
    title: "Looked after, every day",
    text: "A good-morning voice note, reminders at each medicine time, and a summary for you at the time you choose.",
    chip: "📋 Your summary · 7:00 PM your time",
  },
];

export function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.55"] });
  const scaleY = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="how" className="scroll-mt-24 py-16 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow="How it works"
          title="Three steps. Nothing for your parent to install."
          sub="Everything happens on the WhatsApp your parent already uses."
        />
        <div ref={ref} className="relative mx-auto mt-12 max-w-4xl sm:mt-20">
          <div className="absolute bottom-0 left-6 top-0 w-px bg-border md:left-1/2" aria-hidden>
            <motion.div style={{ scaleY }} className="h-full w-full origin-top bg-gradient-to-b from-brand via-brand to-saffron" />
          </div>
          <div className="space-y-12 md:space-y-24">
            {STEPS.map(({ icon: Icon, title, text, chip }, i) => (
              <div key={title} className={cn("relative grid items-center gap-6 pl-16 md:grid-cols-2 md:gap-16 md:pl-0")}>
                <motion.span
                  initial={{ scale: 0.4, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: true, margin: "-120px" }}
                  transition={{ duration: 0.6, ease: EASE }}
                  className="absolute left-6 top-0 z-10 grid size-12 -translate-x-1/2 place-items-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/30 ring-8 ring-background md:left-1/2 md:top-1/2 md:-translate-y-1/2"
                >
                  <Icon className="size-5" />
                </motion.span>
                <Reveal className={cn(i % 2 === 1 && "md:col-start-2")}>
                  <div className={cn(i % 2 === 0 && "md:text-right")}>
                    <span className="text-sm font-semibold text-brand">Step {i + 1}</span>
                    <h3 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h3>
                    <p className="mt-3 text-lg leading-relaxed text-muted-foreground">{text}</p>
                    <span className="mt-5 inline-block rounded-full border border-border bg-white px-4 py-2 text-sm font-medium text-primary shadow-sm">
                      {chip}
                    </span>
                  </div>
                </Reveal>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

// ── Features: the screen pins and the cards slide sideways as you scroll ──

function useClock(tz: string) {
  const [now, setNow] = useState("");
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }));
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, [tz]);
  return now;
}

const DOSES = [
  { time: "8:00 AM", name: "Dolo 650", dose: "1 tablet", state: "✅ Taken", tone: "bg-brand-soft text-primary" },
  { time: "2:00 PM", name: "BP syrup", dose: "5 ml", state: "⏰ Reminded", tone: "bg-amber-50 text-amber-800" },
  { time: "9:00 PM", name: "Metformin", dose: "1 tablet", state: "🕘 Later", tone: "bg-muted text-muted-foreground" },
];

const CHAIN = [
  { who: "Amma", sub: "pressed 🆘 I need help" },
  { who: "Rahul (you)", sub: "alerted instantly" },
  { who: "Priya, neighbour", sub: "after 10 min" },
  { who: "Ravi, cousin", sub: "until someone answers" },
];

function FeatureCard({
  icon: Icon, n, title, text, children, dark = false,
}: { icon: typeof Mic; n: string; title: string; text: string; children: ReactNode; dark?: boolean }) {
  return (
    <article
      className={cn(
        "flex w-[82vw] shrink-0 flex-col rounded-[1.75rem] border p-6 sm:h-[min(540px,72svh)] sm:w-[500px] sm:rounded-[2rem] sm:p-9",
        dark ? "border-transparent bg-primary text-white" : "border-border/80 bg-white",
      )}
    >
      <div className="flex items-center justify-between">
        <span className={cn("grid size-12 place-items-center rounded-2xl", dark ? "bg-white/10" : "bg-brand-soft text-primary")}>
          <Icon className="size-5" />
        </span>
        <span className={cn("text-sm font-semibold tabular-nums", dark ? "text-white/40" : "text-muted-foreground/60")}>{n}</span>
      </div>
      <h3 className="mt-4 text-xl font-bold tracking-tight sm:mt-6 sm:text-[28px]">{title}</h3>
      <p className={cn("mt-2 text-sm leading-relaxed sm:text-base", dark ? "text-white/70" : "text-muted-foreground")}>{text}</p>
      <div className="mt-auto pt-4 sm:pt-6">{children}</div>
    </article>
  );
}

export function Features() {
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [dist, setDist] = useState(0);
  const parentTime = useClock("Asia/Kolkata");
  const childTime = useClock("America/New_York");

  useEffect(() => {
    const measure = () => track.current && setDist(Math.max(0, track.current.scrollWidth - window.innerWidth));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, (v) => -v * dist);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section id="features" ref={ref} className="relative scroll-mt-0" style={{ height: `calc(100svh + ${dist}px)` }}>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        <Container className="flex items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">What ParentVox does</span>
            <h2 className="mt-3 text-[32px] font-bold leading-[1.05] tracking-tight sm:text-5xl">
              Everything your parent needs. Nothing they have to learn.
            </h2>
          </div>
          <div className="hidden h-1 w-40 shrink-0 overflow-hidden rounded-full bg-border sm:block">
            <motion.div style={{ width: bar }} className="h-full bg-primary" />
          </div>
        </Container>

        <motion.div ref={track} style={{ x }} className="mt-6 flex sm:mt-10 w-max gap-5 px-4 sm:px-6 lg:px-[max(2rem,calc((100vw-72rem)/2+2rem))]">
          <FeatureCard icon={Mic} n="01" title="Voice notes in their own language" text="A warm good-morning voice note in Telugu, Hindi, Tamil and 8 more. Your parent simply replies by speaking.">
            <div className="space-y-2.5 rounded-2xl bg-[#efe9dd] p-4 text-sm">
              <div className="flex max-w-[92%] items-center gap-3 rounded-2xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">
                <Wave bars={[8, 14, 20, 12, 18, 9, 15, 21, 11, 16]} className="shrink-0 text-primary" />
                <span>शुभ प्रभात पापा! आज आप कैसा महसूस कर रहे हैं?</span>
              </div>
              <div className="ml-auto flex max-w-[92%] items-center gap-3 rounded-2xl rounded-tr-sm bg-wa px-3 py-2 shadow-sm">
                <Wave bars={[10, 16, 12, 20, 9, 14, 18, 11]} className="shrink-0 text-primary" />
                <span>बहुत अच्छा बेटा, आज पार्क गया था 🙂</span>
              </div>
            </div>
          </FeatureCard>

          <FeatureCard icon={Pill} n="02" title="Medicines, right on time" text="A reminder at each exact time. Not taken? Two more, then you're alerted.">
            <ul className="space-y-2">
              {DOSES.map((d) => (
                <li key={d.time} className="flex items-center justify-between gap-2 rounded-xl border border-border/80 px-4 py-3 text-sm">
                  <span>
                    <span className="font-semibold">{d.time}</span>
                    <span className="block text-xs text-muted-foreground">{d.name} · {d.dose}</span>
                  </span>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", d.tone)}>{d.state}</span>
                </li>
              ))}
            </ul>
          </FeatureCard>

          <FeatureCard dark icon={BellRing} n="03" title="Alerts that don't stop" text="A fall, chest pain or “I need help” alerts you first, then your contacts, until someone answers.">
            <ol className="relative space-y-3.5 pl-7">
              <span className="absolute bottom-2 left-[7px] top-2 w-px bg-white/20" aria-hidden />
              {CHAIN.map((c, i) => (
                <li key={c.who} className="relative text-sm">
                  <span className={cn("absolute -left-7 top-1 size-3.5 rounded-full ring-4 ring-primary", i === 0 ? "bg-red-400" : "bg-[#8fd694]")} />
                  <span className="font-semibold">{c.who}</span> <span className="text-white/60">· {c.sub}</span>
                </li>
              ))}
            </ol>
          </FeatureCard>

          <FeatureCard icon={Globe2} n="04" title="Two time zones, one family" text="Messages follow your parent's clock. Your summary follows yours.">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-muted p-4">
                <p className="text-xs text-muted-foreground">Amma · Hyderabad</p>
                <p className="mt-1 text-3xl font-bold tabular-nums" suppressHydrationWarning>{parentTime || "—"}</p>
              </div>
              <div className="rounded-2xl bg-primary p-4 text-white">
                <p className="text-xs text-white/60">You · New York</p>
                <p className="mt-1 text-3xl font-bold tabular-nums" suppressHydrationWarning>{childTime || "—"}</p>
              </div>
            </div>
          </FeatureCard>

          <FeatureCard icon={Brain} n="05" title="Remembers what matters" text="Every chat builds on the last, so it feels personal, not robotic.">
            <div className="flex flex-wrap gap-2">
              {["👵 Calls her “Amma”", "🦵 Knee pain since Monday", "🎂 Grandson's birthday on Friday", "📺 Loves the evening bhajans"].map((m) => (
                <span key={m} className="rounded-full border border-border bg-cream px-3.5 py-2 text-sm font-medium">{m}</span>
              ))}
            </div>
          </FeatureCard>

          <FeatureCard icon={LayoutDashboard} n="06" title="Your family dashboard" text="See today at a glance. Change times, medicines and emergency contacts yourself, any time.">
            <div className="rounded-2xl border border-border/80 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Amma today</p>
              {[["Mood", "Cheerful 🙂"], ["Sleep", "Slept well"], ["Medicines", "3 of 3 ✅"], ["Pain", "Knee, mild"]].map(([k, v]) => (
                <div key={k} className="mt-2.5 flex justify-between text-sm"><span className="text-muted-foreground">{k}</span><span className="font-medium">{v}</span></div>
              ))}
            </div>
          </FeatureCard>
        </motion.div>
      </div>
    </section>
  );
}

// ── Safety: cards stack on top of each other as you scroll ────────────────

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!inView || reduce || !ref.current) return;
    const el = ref.current;
    const controls = animate(0, to, { duration: 1.8, ease: EASE, onUpdate: (v) => (el.textContent = String(Math.round(v))) });
    return () => controls.stop();
  }, [inView, reduce, to]);
  return <span ref={ref}>{to}</span>;
}

const STATS = [
  { value: 11, suffix: "", label: "Indian languages" },
  { value: 30, suffix: " min", label: "Until a missed medicine is reminded again" },
  { value: 10, suffix: " min", label: "Between each step of an urgent alert" },
  { value: 4, suffix: " hrs", label: "No reply after the good morning? You're alerted" },
];

const SAFETY = [
  {
    icon: ShieldCheck,
    tone: "bg-forest text-white",
    title: "Built so no emergency is missed",
    text: "Every reply is checked for danger signs, by AI and by a keyword safety net. Falls, chest pain and “help” trigger an urgent alert, which escalates until someone taps “I'm handling it”. Your parent's address and nearest hospital go with every alert.",
    visual: (
      <div className="rounded-2xl bg-white/10 p-5 text-sm backdrop-blur">
        <p className="font-semibold">🚨 URGENT: Amma said she fell</p>
        <p className="mt-1 text-white/70">Address and nearest hospital attached. Please call her now.</p>
        <span className="mt-4 inline-block rounded-lg bg-white px-3 py-1.5 font-medium text-primary">🙋 I&apos;m handling it</span>
      </div>
    ),
  },
  {
    icon: UserCheck,
    tone: "bg-brand-soft text-foreground",
    title: "Consent first",
    text: "Your parent and every emergency contact agree on WhatsApp before we ever message them. Your parent can reply STOP at any time.",
    visual: (
      <div className="rounded-2xl bg-[#efe9dd] p-4 text-sm">
        <div className="max-w-[90%] rounded-2xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">
          Rahul has asked ParentVox to check on you every day. Is that okay?
          <div className="mt-2 flex gap-1.5">
            <span className="rounded-lg bg-primary px-2.5 py-1 text-xs font-medium text-white">✅ Yes, message me daily</span>
            <span className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium">No</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    icon: Lock,
    tone: "bg-cream text-foreground",
    title: "Private, never sold",
    text: "Used only to care for your parent. Never sold, never used for ads, deleted any time. Messages travel through the official WhatsApp Business Platform, and we follow India's DPDP Act, 2023.",
    visual: (
      <div className="grid grid-cols-2 gap-2 text-sm font-medium">
        {["🔒 Never sold", "🚫 No ads", "🗑️ Delete any time", "🇮🇳 DPDP Act, 2023"].map((t) => (
          <span key={t} className="rounded-xl border border-border bg-white px-3 py-3">{t}</span>
        ))}
      </div>
    ),
  },
];

function StackCard({ s, i, p, stack }: { s: (typeof SAFETY)[number]; i: number; p: MotionValue<number>; stack: boolean }) {
  const shrink = useTransform(p, [i / SAFETY.length, 1], [1, 1 - (SAFETY.length - 1 - i) * 0.05]);
  const scale = stack ? shrink : 1;
  const Icon = s.icon;
  return (
    <div className={stack ? "sticky" : undefined} style={stack ? { top: `calc(110px + ${i * 28}px)` } : undefined}>
      <motion.article
        style={{ scale, transformOrigin: "50% 0%" }}
        className={cn("grid gap-6 rounded-[1.75rem] p-6 shadow-xl shadow-black/10 sm:gap-8 sm:rounded-[2rem] sm:p-12 md:grid-cols-[1.2fr_1fr] md:items-center", s.tone)}
      >
        <div>
          <Icon className="size-8 opacity-80" />
          <h3 className="mt-4 text-2xl font-bold tracking-tight sm:mt-5 sm:text-4xl">{s.title}</h3>
          <p className="mt-3 text-[15px] leading-relaxed opacity-75 sm:mt-4 sm:text-lg">{s.text}</p>
        </div>
        {s.visual}
      </motion.article>
    </div>
  );
}

/** Stacking cards need room: only on tablets and up (on phones a card is taller than the screen). */
function useWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return wide;
}

export function Safety() {
  const ref = useRef<HTMLDivElement>(null);
  const wide = useWide();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  return (
    <section id="safety" className="scroll-mt-24 py-16 sm:py-32">
      <Container>
        <SectionHeading
          eyebrow="Safety first"
          title="Gentle every day. Serious when it matters."
          sub="ParentVox is a companion, not a medical service. In any emergency, always call 112 first."
        />
        <div ref={ref} className="mx-auto mt-10 max-w-5xl space-y-5 sm:mt-16 sm:space-y-8 md:pb-10">
          {SAFETY.map((s, i) => <StackCard key={s.title} s={s} i={i} p={scrollYProgress} stack={wide} />)}
        </div>
        <div className="mx-auto mt-5 grid max-w-5xl grid-cols-2 gap-3 sm:mt-10 sm:gap-4 md:grid-cols-4">
          {STATS.map((s, i) => (
            <Reveal key={s.label} delay={i * 0.08}>
              <div className="h-full rounded-3xl border border-border/80 bg-white p-5 sm:p-6">
                <p className="text-4xl font-bold tracking-tight text-primary sm:text-5xl">
                  <CountUp to={s.value} />
                  <span className="text-2xl text-muted-foreground">{s.suffix}</span>
                </p>
                <p className="mt-2 text-sm leading-snug text-muted-foreground">{s.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}

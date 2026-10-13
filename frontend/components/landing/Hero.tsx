"use client";

import { motion, type MotionValue, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, CheckCheck, Clock3, Globe2, Play, Smartphone } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/shadcn/button";
import { appHref } from "@/lib/appUrl";
import { cn } from "@/lib/utils";
import { Container, Wave } from "./shared";

const EASE = [0.22, 1, 0.36, 1] as const;

/** One morning on WhatsApp, in Telugu, with English under each message. */
const CHAT = [
  { who: "pv", voice: true, text: "శుభోదయం అమ్మా! రాత్రి బాగా నిద్రపోయారా?", en: "Good morning Amma! Did you sleep well?", time: "9:00 AM" },
  { who: "parent", voice: true, text: "బాగానే నిద్రపోయాను, కొంచెం మోకాలు నొప్పి.", en: "Slept well, slight knee pain.", time: "9:04 AM" },
  { who: "pv", voice: false, text: "విశ్రాంతి తీసుకోండి అమ్మా. రాహుల్‌కి చెప్తాను 🙏", en: "Please rest, Amma. I'll let Rahul know.", time: "9:04 AM" },
] as const;

const WAVE = [6, 12, 18, 10, 20, 14, 8, 16, 19, 9, 13, 17, 7, 14, 10];
const WORDS = ["Your", "parents,", "cared", "for", "every", "single", "day."];
/** Where the children who sign up usually live (the parent is in India). */
const ABROAD = ["US", "GB", "CA", "AU", "AE"];

function Phone() {
  return (
    <div className="w-[290px] sm:w-[330px]">
      <div className="rounded-[2.8rem] bg-forest p-2.5 shadow-[0_50px_100px_-30px_rgba(15,42,28,0.55)] ring-1 ring-black/10">
        <div className="overflow-hidden rounded-[2.3rem] bg-[#efe9dd]">
          <div className="flex items-center gap-3 bg-primary px-4 pb-3 pt-6 text-white">
            <span className="grid size-9 place-items-center rounded-full bg-brand text-sm font-bold">P</span>
            <div className="leading-tight">
              <p className="text-sm font-semibold">ParentVox</p>
              <p className="text-[11px] text-white/70">Amma&apos;s daily companion</p>
            </div>
          </div>
          <div className="space-y-2.5 px-3 py-4 text-[13px]">
            {CHAT.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 14, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 1.3 + i * 0.7, duration: 0.5, ease: EASE }}
                className={cn(
                  "max-w-[86%] rounded-2xl px-3 py-2 shadow-sm",
                  m.who === "parent" ? "ml-auto origin-bottom-right rounded-tr-sm bg-wa" : "origin-bottom-left rounded-tl-sm bg-white",
                )}
              >
                {m.voice && (
                  <div className="mb-1 flex items-center gap-2 text-primary">
                    <span className="grid size-6 place-items-center rounded-full bg-primary text-white">
                      <Play className="size-3 fill-current" />
                    </span>
                    <Wave bars={WAVE} className="h-5" />
                  </div>
                )}
                <p className="leading-snug text-foreground">{m.text}</p>
                <p className="mt-0.5 text-[11px] italic text-muted-foreground">{m.en}</p>
                <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
                  {m.time} {m.who === "parent" && <CheckCheck className="size-3 text-sky-500" />}
                </p>
              </motion.div>
            ))}
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 3.4, duration: 0.5, ease: EASE }}
              className="max-w-[86%] origin-bottom-left rounded-2xl rounded-tl-sm bg-white px-3 py-2 shadow-sm"
            >
              <p className="leading-snug">💊 మందు సమయం: Dolo 650 (1 tablet)</p>
              <p className="mt-0.5 text-[11px] italic text-muted-foreground">Time for your medicine: Dolo 650</p>
              <div className="mt-2 grid grid-cols-2 gap-1.5 text-center text-[12px] font-medium">
                <motion.span
                  initial={{ backgroundColor: "#ffffff", color: "#123524" }}
                  animate={{ backgroundColor: "#123524", color: "#ffffff" }}
                  transition={{ delay: 4.3, duration: 0.4 }}
                  className="rounded-lg border border-border py-1.5"
                >
                  ✅ వేసుకున్నాను
                </motion.span>
                <span className="rounded-lg border border-border py-1.5 text-primary">❌ ఇంకా లేదు</span>
              </div>
              <p className="mt-1 text-right text-[10px] text-muted-foreground">2:00 PM</p>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Update chips around the phone. They drift apart (parallax) as you scroll. */
const CHIPS = [
  { icon: "✅", title: "Dolo 650 taken", sub: "2:02 PM · Hyderabad", cls: "left-[-250px] top-[12%]", dx: -80, dy: -60 },
  { icon: "📋", title: "Daily summary sent to Rahul", sub: "7:00 PM · New York", cls: "right-[-290px] top-[30%]", dx: 90, dy: -100 },
  { icon: "🩺", title: "Knee pain noted", sub: "Asked again tomorrow", cls: "left-[-230px] top-[58%]", dx: -100, dy: 20 },
  { icon: "🌅", title: "Good morning, in Telugu", sub: "Voice note · 9:00 AM", cls: "right-[-250px] top-[70%]", dx: 80, dy: 40 },
];

function Chip({ c, p, i }: { c: (typeof CHIPS)[number]; p: MotionValue<number>; i: number }) {
  const x = useTransform(p, [0, 1], [0, c.dx]);
  const y = useTransform(p, [0, 1], [0, c.dy]);
  return (
    <motion.div style={{ x, y }} className={cn("absolute hidden lg:block", c.cls)}>
      <motion.div
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 1.6 + i * 0.25, duration: 0.7, ease: EASE }}
        className="flex items-center gap-3 whitespace-nowrap rounded-2xl border border-border/70 bg-white/90 px-4 py-3 shadow-xl shadow-black/5 backdrop-blur"
      >
        <span className="grid size-9 place-items-center rounded-full bg-brand-soft text-base">{c.icon}</span>
        <div className="leading-tight">
          <p className="text-sm font-semibold">{c.title}</p>
          <p className="text-xs text-muted-foreground">{c.sub}</p>
        </div>
      </motion.div>
    </motion.div>
  );
}

export function Hero() {
  const stage = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // The phone starts tilted back and straightens up / zooms in as it scrolls to the middle of the screen.
  const { scrollYProgress: p } = useScroll({ target: stage, offset: ["start end", "center center"] });
  const rotateX = useTransform(p, [0, 1], [reduce ? 0 : 28, 0]);
  const scale = useTransform(p, [0, 1], [reduce ? 1 : 0.86, 1]);

  return (
    <section className="relative overflow-hidden pb-12 pt-28 sm:pb-24 sm:pt-40">
      {/* soft light and a faint grid */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="pv-aurora absolute left-1/2 top-[-10%] size-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(58,138,63,0.18),transparent_60%)]" />
        <div className="pv-aurora absolute right-[-10%] top-[40%] size-[600px] rounded-full bg-[radial-gradient(circle,rgba(232,163,61,0.14),transparent_60%)] [animation-delay:-7s]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,53,36,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(18,53,36,0.05)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_70%)]" />
      </div>

      <Container className="relative text-center">
        <motion.span
          initial={{ opacity: 0, y: 16, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: EASE }}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-white/80 px-4 py-1.5 text-[13px] font-medium shadow-sm backdrop-blur"
        >
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-70" />
            <span className="relative inline-flex size-2 rounded-full bg-brand" />
          </span>
          Daily WhatsApp check-ins for parents living alone
        </motion.span>

        <h1 className="mx-auto mt-7 max-w-5xl text-[46px] font-bold leading-[0.98] tracking-[-0.035em] sm:text-7xl lg:text-[92px]">
          {WORDS.map((w, i) => (
            <span key={i} className="-mb-[0.12em] inline-block overflow-hidden pb-[0.18em] align-bottom">
              <motion.span
                className={cn("inline-block", i >= 4 && "-mb-[0.15em] bg-gradient-to-r from-brand via-[#5aa65c] to-saffron bg-clip-text pb-[0.15em] text-transparent")}
                initial={{ y: "115%", rotate: 4 }}
                animate={{ y: 0, rotate: 0 }}
                transition={{ duration: 1, ease: EASE, delay: 0.15 + i * 0.07 }}
              >
                {w}
              </motion.span>
              {i < WORDS.length - 1 && " "}
            </span>
          ))}
        </h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.7, ease: EASE }}
          className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-muted-foreground sm:text-xl"
        >
          A warm voice note every morning on WhatsApp, in their own language. Medicine reminders at the right time. And an
          alert to you the moment something feels wrong, wherever in the world you are.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.85, ease: EASE }}
          className="mt-9 flex flex-col justify-center gap-3 sm:flex-row"
        >
          <Button asChild size="lg" className="group h-13 rounded-full px-8 text-base shadow-xl shadow-primary/25">
            <a href={appHref("/signup")}>
              Start free for 2 weeks <ArrowRight className="transition-transform group-hover:translate-x-1" />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-13 rounded-full bg-white/80 px-8 text-base">
            <a href="#how">See how it works</a>
          </Button>
        </motion.div>

        <motion.ul
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.9, delay: 1.1 }}
          className="mt-8 flex flex-wrap justify-center gap-x-7 gap-y-2 text-sm text-muted-foreground"
        >
          <li className="flex items-center gap-2"><Smartphone className="size-4 text-brand" /> Nothing to install for your parent</li>
          <li className="flex items-center gap-2"><Globe2 className="size-4 text-brand" /> 11 Indian languages</li>
          <li className="flex items-center gap-2"><Clock3 className="size-4 text-brand" /> Works across time zones</li>
        </motion.ul>

        {/* The buyer is usually the son or daughter abroad; the parent is in India. */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 1.25, ease: EASE }}
          className="mx-auto mt-6 inline-flex max-w-full flex-wrap items-center justify-center gap-x-3 gap-y-1.5 rounded-2xl border sm:rounded-full border-border/80 bg-white/70 px-4 py-2 text-sm backdrop-blur"
        >
          <span className="flex -space-x-1.5" aria-hidden>
            {ABROAD.map((c) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={c} src={`/flags/${c}.svg`} alt="" className="size-5 rounded-full object-cover ring-2 ring-white" />
            ))}
          </span>
          <span className="text-muted-foreground">
            For families in the <b className="font-semibold text-foreground">US, UK, Canada, Australia, the UAE</b> and everywhere else
          </span>
        </motion.div>

        {/* The phone stage */}
        <div ref={stage} className="relative mt-16 [perspective:1600px] sm:mt-20">
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.3, delay: 0.5, ease: EASE }}
          >
            <motion.div style={{ rotateX, scale, transformOrigin: "50% 100%" }} className="relative mx-auto w-fit text-left">
              <div className="absolute -inset-x-20 bottom-0 -z-10 h-40 rounded-full bg-brand/25 blur-3xl" aria-hidden />
              <Phone />
              {CHIPS.map((c, i) => <Chip key={c.title} c={c} p={p} i={i} />)}
            </motion.div>
          </motion.div>
        </div>
      </Container>
    </section>
  );
}

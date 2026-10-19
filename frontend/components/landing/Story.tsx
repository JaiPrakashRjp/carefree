"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Container, Eyebrow, Wave } from "./shared";

const EASE = [0.22, 1, 0.36, 1] as const;

type Msg = { side: "in" | "out"; text: string; en?: string; voice?: boolean; buttons?: string[]; time: string };

/**
 * "A day with ParentVox": the screen pins while you scroll, and each step changes the clock, the story and the
 * WhatsApp chat on the phone. Example: Amma lives in Hyderabad, Rahul lives in New York (9½ hours behind).
 */
const STEPS: { amma: string; you: string; chat: "Amma" | "Rahul"; title: string; text: string; msgs: Msg[] }[] = [
  {
    amma: "8:00 AM", you: "10:30 PM", chat: "Amma",
    title: "Medicine, at the exact time",
    text: "Amma gets a reminder for every medicine at the time she takes it, with simple Taken / Not yet buttons.",
    msgs: [{ side: "in", text: "💊 మందు సమయం: Dolo 650 (1 tablet)", en: "Time for your medicine: Dolo 650", buttons: ["✅ Taken", "❌ Not yet", "🆘 Help"], time: "8:00 AM" }],
  },
  {
    amma: "9:00 AM", you: "11:30 PM", chat: "Amma",
    title: "A warm good morning",
    text: "A voice note in her own language. She simply replies by speaking, like talking to family.",
    msgs: [
      { side: "in", voice: true, text: "శుభోదయం అమ్మా! రాత్రి బాగా నిద్రపోయారా?", en: "Good morning Amma! Did you sleep well?", time: "9:00 AM" },
      { side: "out", voice: true, text: "బాగానే నిద్రపోయాను, కొంచెం మోకాలు నొప్పి.", en: "Slept well, slight knee pain.", time: "9:04 AM" },
    ],
  },
  {
    amma: "2:10 PM", you: "4:40 AM", chat: "Amma",
    title: "Not taken? We remind her again",
    text: "If a medicine isn't marked as taken, ParentVox reminds her twice more, 10 minutes apart, then lets you know.",
    msgs: [
      { side: "in", text: "💊 BP syrup (5 ml)", en: "2:00 PM reminder", time: "2:00 PM" },
      { side: "in", text: "అమ్మా, BP syrup వేసుకున్నారా?", en: "Amma, did you take your BP syrup?", buttons: ["✅ Taken", "❌ Not yet"], time: "2:10 PM" },
      { side: "out", text: "✅ Taken", time: "2:11 PM" },
    ],
  },
  {
    amma: "4:30 AM", you: "7:00 PM", chat: "Rahul",
    title: "Your daily update",
    text: "At the time you choose, a short summary of Amma's day: mood, sleep and every medicine.",
    msgs: [{ side: "in", text: "📋 Amma's day: cheerful 🙂, slept well, mild knee pain. Medicines: 3 of 3 taken ✅", time: "7:00 PM" }],
  },
  {
    amma: "Any time", you: "Any time", chat: "Rahul",
    title: "When something is wrong",
    text: "A fall, chest pain or “I need help” alerts you instantly, then your emergency contacts, one by one, until someone answers.",
    msgs: [
      { side: "in", text: "🚨 URGENT: Amma said she fell and can't get up. Please call her now.", time: "Now" },
      { side: "in", text: "Tap if you're handling it. Otherwise Priya (neighbour) is alerted in 10 minutes.", buttons: ["🙋 I'm handling it"], time: "Now" },
    ],
  },
];

function Bubble({ m, i }: { m: Msg; i: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.15 + i * 0.35, duration: 0.45, ease: EASE }}
      className={cn(
        "max-w-[88%] rounded-2xl px-3 py-2 text-[13px] shadow-sm",
        m.side === "out" ? "ml-auto origin-bottom-right rounded-tr-sm bg-wa" : "origin-bottom-left rounded-tl-sm bg-white",
      )}
    >
      {m.voice && <Wave bars={[6, 12, 18, 10, 20, 14, 8, 16, 19, 9, 13, 17]} className="mb-1 h-5 text-primary" />}
      <p className="leading-snug">{m.text}</p>
      {m.en && <p className="mt-0.5 text-[11px] italic text-muted-foreground">{m.en}</p>}
      {m.buttons && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {m.buttons.map((b) => (
            <span key={b} className="rounded-lg border border-border px-2 py-1 text-[11px] font-medium text-primary">{b}</span>
          ))}
        </div>
      )}
      <p className="mt-0.5 text-right text-[10px] text-muted-foreground">{m.time}</p>
    </motion.div>
  );
}

export function Story() {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (v) => setStep(Math.min(STEPS.length - 1, Math.max(0, Math.floor(v * STEPS.length)))));
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const s = STEPS[step];

  return (
    <section ref={ref} className="relative h-[400svh] bg-forest text-white sm:h-[510vh]">
      <div className="sticky top-0 flex h-[100svh] items-center overflow-hidden">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          <div className="pv-aurora absolute left-1/2 top-1/2 size-[60vw] max-w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(58,138,63,0.35),transparent_60%)] blur-2xl" />
          <div className="pv-grain absolute inset-0 opacity-[0.06] mix-blend-overlay" />
        </div>

        <Container className="relative grid items-center gap-5 pt-16 sm:gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <Eyebrow className="text-[#8fd694]">A day with ParentVox</Eyebrow>
            <p className="mt-3 hidden text-sm text-white/50 sm:block">Amma lives in Hyderabad. Rahul lives in New York.</p>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-6 sm:max-w-md">
              {[["Amma's time", s.amma], ["Your time", s.you]].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur">
                  <p className="text-xs text-white/50">{label}</p>
                  <div className="relative h-8 overflow-hidden sm:h-12">
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.p
                        key={value}
                        initial={{ y: "100%", opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: "-100%", opacity: 0 }}
                        transition={{ duration: 0.5, ease: EASE }}
                        className="text-2xl font-semibold tabular-nums sm:text-4xl"
                      >
                        {value}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
              ))}
            </div>

            <div className="relative mt-5 min-h-[120px] sm:mt-8 sm:min-h-[170px]">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 30, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -20, filter: "blur(8px)" }}
                  transition={{ duration: 0.5, ease: EASE }}
                >
                  <h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-5xl">{s.title}</h2>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/70 sm:mt-4 sm:text-lg">{s.text}</p>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-3 flex items-center gap-4 sm:mt-4">
              <div className="h-1 w-40 overflow-hidden rounded-full bg-white/10">
                <motion.div style={{ width: bar }} className="h-full rounded-full bg-gradient-to-r from-[#8fd694] to-saffron" />
              </div>
              <span className="text-sm tabular-nums text-white/50">{step + 1} / {STEPS.length}</span>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="w-[250px] rounded-[2.2rem] bg-[#0b1d13] p-2 sm:w-[300px] sm:rounded-[2.6rem] sm:p-2.5 shadow-[0_60px_120px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10">
              <div className="flex h-[min(330px,38svh)] flex-col overflow-hidden rounded-[1.8rem] sm:h-[480px] sm:rounded-[2.1rem] bg-[#efe9dd] text-foreground">
                <div className="flex items-center gap-3 bg-primary px-4 pb-2.5 pt-4 text-white sm:pb-3 sm:pt-5">
                  <span className="grid size-9 place-items-center rounded-full bg-brand text-sm font-bold">P</span>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold">ParentVox</p>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.p key={s.chat} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[11px] text-white/70">
                        {s.chat === "Amma" ? "Chat with Amma · Hyderabad" : "Chat with Rahul · New York"}
                      </motion.p>
                    </AnimatePresence>
                  </div>
                </div>
                <div className="flex flex-1 flex-col justify-end gap-2.5 px-3 py-3 sm:py-4">
                  <AnimatePresence mode="wait">
                    <motion.div key={step} exit={{ opacity: 0, y: -30 }} transition={{ duration: 0.3 }} className="flex flex-col gap-2.5">
                      {s.msgs.map((m, i) => <Bubble key={i} m={m} i={i} />)}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </div>
    </section>
  );
}

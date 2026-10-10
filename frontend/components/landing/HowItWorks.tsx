"use client";

import { animate, onScroll, type Scope, stagger } from "animejs";
import { CalendarClock, ClipboardList, HeartHandshake } from "lucide-react";
import { useCallback, useRef } from "react";
import { playOnEnter, prefersReducedMotion, useReveal } from "./useReveal";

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
  const root = useRef<HTMLElement>(null);
  const extra = useCallback((_scope: Scope) => {
    if (prefersReducedMotion()) return;
    // The line between the steps fills in as you scroll through the section
    animate(".lp-steps-line span", {
      scaleX: [0, 1],
      ease: "linear",
      autoplay: onScroll({ target: ".lp-steps", enter: "bottom-=100 top", leave: "center+=100 center", sync: 0.6 }),
    });
    playOnEnter(".lp-steps", ".lp-step-num", { scale: [0.6, 1], opacity: [0, 1], delay: stagger(220), duration: 700, ease: "outBack(2)" });
  }, []);
  useReveal(root, extra);

  return (
    <section className="lp-section" id="how" ref={root}>
      <div className="lp-head" data-reveal>
        <span className="lp-eyebrow">How it works</span>
        <h2>Three steps. Nothing for your parent to install.</h2>
        <p>Everything happens on the WhatsApp your parent already uses.</p>
      </div>
      <div className="lp-steps">
        <div className="lp-steps-line" aria-hidden>
          <span />
        </div>
        {STEPS.map(({ icon: Icon, title, text, chip }, i) => (
          <article className="lp-step" key={title} data-reveal>
            <span className="lp-step-num">{i + 1}</span>
            <span className="lp-icon"><Icon size={20} /></span>
            <h3>{title}</h3>
            <p>{text}</p>
            <span className="lp-chip">{chip}</span>
          </article>
        ))}
      </div>
    </section>
  );
}

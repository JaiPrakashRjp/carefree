"use client";

import { animate, createScope, createTimeline, splitText, stagger, utils } from "animejs";
import { ArrowRight, Check, Clock3, Globe2, PlayCircle, Smartphone } from "lucide-react";
import { useEffect, useRef } from "react";
import { appHref } from "@/lib/appUrl";
import { prefersReducedMotion } from "./useReveal";

/** The headline's last word cycles through these, written in each language's own script. */
const SWAP = ["తెలుగు", "हिन्दी", "தமிழ்", "ಕನ್ನಡ", "മലയാളം", "বাংলা", "मराठी", "ગુજરાતી", "ਪੰਜਾਬੀ", "ଓଡ଼ିଆ", "English"];

/** One morning on WhatsApp, in Telugu, with English translations under each message. */
const CHAT = [
  { who: "pv", kind: "voice", text: "శుభోదయం అమ్మా! రాత్రి బాగా నిద్రపోయారా?", en: "Good morning Amma! Did you sleep well?", time: "9:00 AM" },
  { who: "parent", kind: "voice", text: "బాగానే నిద్రపోయాను, కొంచెం మోకాలు నొప్పి.", en: "Slept well, slight knee pain.", time: "9:04 AM" },
  { who: "pv", kind: "text", text: "విశ్రాంతి తీసుకోండి అమ్మా. రాహుల్‌కి చెప్తాను 🙏", en: "Please rest, Amma. I'll let Rahul know.", time: "9:04 AM" },
  { who: "pv", kind: "meds", text: "💊 మందు సమయం: Dolo 650 (1 tablet)", en: "Time for your medicine: Dolo 650", time: "2:00 PM" },
] as const;

const WAVE = [6, 12, 18, 10, 22, 14, 8, 16, 20, 9, 13, 18, 7, 15, 11, 19, 8, 12];

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!root.current) return;
    if (prefersReducedMotion()) return;
    let timer: ReturnType<typeof setInterval> | undefined;

    const scope = createScope({ root }).add(() => {
      // Soft moving glow behind the hero
      animate(".lp-blob", {
        x: () => utils.random(-70, 70),
        y: () => utils.random(-40, 40),
        scale: () => utils.random(0.9, 1.2, 2),
        duration: () => utils.random(6000, 9000),
        ease: "inOutSine",
        loop: true,
        alternate: true,
      });

      // Headline words rise in one after another
      const { words } = splitText(".lp-hero-line", { words: { wrap: "clip" } });
      utils.set(".lp-hero-fade", { opacity: 0, y: 18 });
      utils.set(".lp-msg, .lp-float, .lp-swap-wrap", { opacity: 0 });

      createTimeline({ defaults: { ease: "outExpo" } })
        .add(".lp-hero-badge", { opacity: [0, 1], y: [12, 0], duration: 600 })
        .add(words, { y: ["100%", "0%"], duration: 900, delay: stagger(55) }, "-=300")
        .add(".lp-swap-wrap", { opacity: [0, 1], y: [20, 0], duration: 700 }, "-=500")
        .add(".lp-hero-fade", { opacity: 1, y: 0, duration: 700, delay: stagger(100) }, "-=600")
        .add(".lp-phone", { opacity: [0, 1], y: [40, 0], rotate: [3, 0], duration: 1000 }, "-=900")
        .add(".lp-msg", { opacity: [0, 1], y: [14, 0], scale: [0.96, 1], duration: 500, delay: stagger(700) }, "-=200")
        .add(".lp-med-taken", { backgroundColor: ["#ffffff", "#262e29"], color: ["#0a7d64", "#ffffff"], duration: 400 }, "+=300")
        .add(".lp-float", { opacity: [0, 1], x: [24, 0], duration: 700, delay: stagger(250) }, "-=100");

      // Voice notes "play"
      animate(".lp-wave span", {
        scaleY: () => utils.random(0.35, 1, 2),
        duration: () => utils.random(350, 700),
        ease: "inOutSine",
        loop: true,
        alternate: true,
        delay: stagger(40),
      });

      // "…in తెలుగు" → "…in हिन्दी" → …
      const swap = root.current!.querySelector<HTMLElement>(".lp-swap");
      let i = 0;
      timer = setInterval(() => {
        if (!swap) return;
        animate(swap, {
          y: [0, -14],
          opacity: [1, 0],
          duration: 260,
          ease: "inQuad",
          onComplete: () => {
            i = (i + 1) % SWAP.length;
            swap.textContent = SWAP[i];
            animate(swap, { y: [14, 0], opacity: [0, 1], duration: 380, ease: "outBack(1.6)" });
          },
        });
      }, 2200);
    });
    return () => {
      if (timer) clearInterval(timer);
      scope.revert();
    };
  }, []);

  return (
    <section className="lp-hero" ref={root}>
      <div className="lp-blob lp-blob-1" aria-hidden />
      <div className="lp-blob lp-blob-2" aria-hidden />
      <div className="lp-blob lp-blob-3" aria-hidden />
      <div className="lp-grain" aria-hidden />

      <div className="lp-hero-copy">
        <span className="lp-badge lp-hero-badge">
          <span className="lp-dot" /> Daily WhatsApp check-ins for parents living alone
        </span>
        <h1 className="lp-hero-title">
          <span className="lp-hero-line">Your parents, cared for every single day</span>
          <span className="lp-swap-wrap">
            in <span className="lp-swap">{SWAP[0]}</span>
          </span>
        </h1>
        <p className="lp-lead lp-hero-fade">
          Every morning ParentVox sends your mum or dad a warm voice note on WhatsApp, in their own language. It reminds
          them about every medicine at the right time, listens to their replies, and tells you the moment something feels
          wrong, wherever in the world you are.
        </p>
        <div className="lp-cta-row lp-hero-fade">
          <a href={appHref("/signup")} className="btn btn-primary lp-btn-lg">
            Start free for 2 weeks <ArrowRight size={18} />
          </a>
          <a href="#how" className="btn btn-soft lp-btn-lg">
            <PlayCircle size={18} /> See how it works
          </a>
        </div>
        <ul className="lp-trust lp-hero-fade">
          <li><Smartphone size={16} /> Nothing to install for your parent</li>
          <li><Globe2 size={16} /> 11 Indian languages</li>
          <li><Clock3 size={16} /> Works across time zones</li>
        </ul>
      </div>

      <div className="lp-hero-visual">
        <div className="lp-phone">
          <div className="lp-phone-screen">
            <div className="lp-phone-head">
              <span className="lp-avatar">P</span>
              <div>
                <strong>ParentVox</strong>
                <small>Amma&apos;s daily companion</small>
              </div>
            </div>
            <div className="lp-chat">
              {CHAT.map((m, i) => (
                <div key={i} className={`lp-msg ${m.who === "parent" ? "lp-out" : "lp-in"}`}>
                  {m.kind === "voice" && (
                    <div className="lp-voice">
                      <span className="lp-play">▶</span>
                      <span className="lp-wave">
                        {WAVE.map((h, j) => (
                          <span key={j} style={{ height: h }} />
                        ))}
                      </span>
                    </div>
                  )}
                  <p className="lp-msg-text">{m.text}</p>
                  <p className="lp-msg-en">{m.en}</p>
                  {m.kind === "meds" && (
                    <div className="lp-msg-btns">
                      <span className="lp-med-taken">✅ వేసుకున్నాను</span>
                      <span>❌ ఇంకా లేదు</span>
                    </div>
                  )}
                  <span className="lp-msg-time">{m.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lp-float lp-float-1">
          <span className="lp-float-ic lp-ok"><Check size={15} /></span>
          <div><strong>Dolo 650 taken</strong><small>2:02 PM · Hyderabad</small></div>
        </div>
        <div className="lp-float lp-float-2">
          <span className="lp-float-ic">📋</span>
          <div><strong>Daily summary sent to Rahul</strong><small>7:00 PM · New York</small></div>
        </div>
        <div className="lp-float lp-float-3">
          <span className="lp-float-ic">🩺</span>
          <div><strong>Knee pain noted</strong><small>Asked again tomorrow</small></div>
        </div>
      </div>
    </section>
  );
}

"use client";

import { animate, type Scope, stagger } from "animejs";
import { BellRing, Brain, Globe2, LayoutDashboard, Mic, Pill } from "lucide-react";
import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { playOnEnter, prefersReducedMotion, useReveal } from "./useReveal";

/** Soft light that follows the cursor across a card. */
const spotlight = (e: MouseEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};

function useClock(tz: string) {
  const [now, setNow] = useState<string>("");
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }));
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, [tz]);
  return now;
}

const DOSES = [
  { time: "8:00 AM", name: "Dolo 650 · 1 tablet", state: "taken" },
  { time: "2:00 PM", name: "BP syrup · 5 ml", state: "reminded" },
  { time: "9:00 PM", name: "Metformin · 1 tablet", state: "later" },
] as const;

const CHAIN = [
  { who: "Amma", sub: "pressed 🆘 I need help" },
  { who: "Rahul (you)", sub: "alerted instantly" },
  { who: "Priya, neighbour", sub: "after 10 min" },
  { who: "Ravi, cousin", sub: "until someone answers" },
];

export function Bento() {
  const root = useRef<HTMLElement>(null);
  const parentTime = useClock("Asia/Kolkata");
  const childTime = useClock("America/New_York");

  const extra = useCallback((_scope: Scope) => {
    if (prefersReducedMotion()) return;
    playOnEnter(".lp-bento", ".lp-dose", { opacity: [0, 1], x: [-16, 0], delay: stagger(160, { start: 400 }), duration: 600, ease: "outExpo" });
    playOnEnter(".lp-bento", ".lp-chain-step", { opacity: [0.25, 1], delay: stagger(450, { start: 500 }), duration: 500, ease: "outQuad" });
    // a signal travels down the alert chain, again and again
    animate(".lp-chain-pulse", { top: ["0%", "100%"], opacity: [0, 1, 1, 0], duration: 2600, ease: "inOutSine", loop: true });
    animate(".lp-mini-wave span", { scaleY: [0.3, 1], duration: 520, ease: "inOutSine", loop: true, alternate: true, delay: stagger(55) });
  }, []);
  useReveal(root, extra);

  return (
    <section className="lp-section" id="features" ref={root}>
      <div className="lp-head" data-reveal>
        <span className="lp-eyebrow">What ParentVox does</span>
        <h2>Everything your parent needs. Nothing they have to learn.</h2>
        <p>One WhatsApp chat that looks after them every day, and keeps you in the loop from anywhere.</p>
      </div>

      <div className="lp-bento">
        {/* Voice */}
        <article className="lp-tile lp-span-4" onMouseMove={spotlight} data-reveal>
          <div className="lp-tile-head">
            <span className="lp-icon"><Mic size={20} /></span>
            <div>
              <h3>Voice notes in their own language</h3>
              <p>A warm good-morning voice note in Telugu, Hindi, Tamil and 8 more. Your parent simply replies by speaking. No typing, no new app.</p>
            </div>
          </div>
          <div className="lp-voice-demo">
            <div className="lp-bubble lp-bubble-in">
              <span className="lp-mini-wave">{[8, 14, 20, 12, 18, 9, 15, 21, 11, 16, 8, 13].map((h, i) => <span key={i} style={{ height: h }} />)}</span>
              <span>शुभ प्रभात पापा! आज आप कैसा महसूस कर रहे हैं?</span>
            </div>
            <div className="lp-bubble lp-bubble-out">
              <span className="lp-mini-wave">{[10, 16, 12, 20, 9, 14, 18, 11].map((h, i) => <span key={i} style={{ height: h }} />)}</span>
              <span>बहुत अच्छा बेटा, आज पार्क गया था 🙂</span>
            </div>
            <p className="lp-caption">“Good morning Papa! How are you feeling?” · “Very good, I went to the park today.”</p>
          </div>
        </article>

        {/* Medicines */}
        <article className="lp-tile lp-span-2" onMouseMove={spotlight} data-reveal>
          <div className="lp-tile-head">
            <span className="lp-icon"><Pill size={20} /></span>
            <div>
              <h3>Medicines, right on time</h3>
              <p>A reminder at each exact time. Not taken? One more after 30 minutes.</p>
            </div>
          </div>
          <ul className="lp-doses">
            {DOSES.map((d) => (
              <li key={d.time} className={`lp-dose lp-dose-${d.state}`}>
                <span className="lp-dose-time">{d.time}</span>
                <span className="lp-dose-name">{d.name}</span>
                <span className="lp-dose-pill">{d.state === "taken" ? "✅ Taken" : d.state === "reminded" ? "⏰ Reminded" : "🕘 Later"}</span>
              </li>
            ))}
          </ul>
        </article>

        {/* Time zones */}
        <article className="lp-tile lp-span-2" onMouseMove={spotlight} data-reveal>
          <div className="lp-tile-head">
            <span className="lp-icon"><Globe2 size={20} /></span>
            <div>
              <h3>Two time zones, one family</h3>
              <p>Messages follow your parent&apos;s clock. Your summary follows yours.</p>
            </div>
          </div>
          <div className="lp-clocks">
            <div className="lp-clock">
              <small>Amma · Hyderabad</small>
              <strong suppressHydrationWarning>{parentTime || "—"}</strong>
            </div>
            <div className="lp-clock lp-clock-you">
              <small>You · New York</small>
              <strong suppressHydrationWarning>{childTime || "—"}</strong>
            </div>
          </div>
        </article>

        {/* Alerts */}
        <article className="lp-tile lp-span-2" onMouseMove={spotlight} data-reveal>
          <div className="lp-tile-head">
            <span className="lp-icon lp-icon-alert"><BellRing size={20} /></span>
            <div>
              <h3>Alerts that don&apos;t stop</h3>
              <p>A fall, chest pain or “I need help” alerts you first, then your contacts, until someone answers.</p>
            </div>
          </div>
          <ol className="lp-chain">
            <span className="lp-chain-rail" aria-hidden><span className="lp-chain-pulse" /></span>
            {CHAIN.map((c, i) => (
              <li key={c.who} className={`lp-chain-step ${i === 0 ? "lp-chain-start" : ""}`}>
                <strong>{c.who}</strong>
                <small>{c.sub}</small>
              </li>
            ))}
          </ol>
        </article>

        {/* Memory */}
        <article className="lp-tile lp-span-2" onMouseMove={spotlight} data-reveal>
          <div className="lp-tile-head">
            <span className="lp-icon"><Brain size={20} /></span>
            <div>
              <h3>Remembers what matters</h3>
              <p>Every chat builds on the last, so it feels personal, not robotic.</p>
            </div>
          </div>
          <div className="lp-memories">
            <span>👵 Calls her “Amma”</span>
            <span>🦵 Knee pain since Monday</span>
            <span>🎂 Grandson&apos;s birthday on Friday</span>
            <span>📺 Loves the evening bhajans</span>
          </div>
        </article>

        {/* Dashboard */}
        <article className="lp-tile lp-span-6 lp-tile-wide" onMouseMove={spotlight} data-reveal>
          <div className="lp-tile-head">
            <span className="lp-icon"><LayoutDashboard size={20} /></span>
            <div>
              <h3>Your family dashboard</h3>
              <p>
                See today at a glance: mood, sleep and every medicine. Change times, medicines and emergency contacts
                yourself, any time.
              </p>
            </div>
          </div>
          <div className="lp-dash">
            <div className="lp-dash-card">
              <small>Amma today</small>
              <div className="lp-dash-kv"><span>Mood</span><strong>Cheerful 🙂</strong></div>
              <div className="lp-dash-kv"><span>Sleep</span><strong>Slept well</strong></div>
              <div className="lp-dash-kv"><span>Pain</span><strong>Knee, mild</strong></div>
            </div>
            <div className="lp-dash-card">
              <small>Medicines today</small>
              {DOSES.map((d) => (
                <div className="lp-dash-kv" key={d.time}>
                  <span>{d.time} · {d.name.split(" · ")[0]}</span>
                  <strong>{d.state === "taken" ? "✅ Taken" : d.state === "reminded" ? "⏰ Reminded" : "🕘 Later"}</strong>
                </div>
              ))}
            </div>
            <div className="lp-dash-card">
              <small>Good morning message</small>
              <strong className="lp-dash-big">9:00 AM</strong>
              <span className="lp-chip">= 11:30 PM for you</span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

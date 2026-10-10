"use client";

import { animate, onScroll, type Scope, stagger } from "animejs";
import { ArrowRight, BellRing, Check, HeartHandshake, Linkedin, Lock, Phone, ShieldCheck, Smartphone, UserCheck, Users } from "lucide-react";
import { useCallback, useRef } from "react";
import { Brand } from "@/components/ui/Brand";
import { appHref } from "@/lib/appUrl";
import { LANGUAGES } from "@/lib/constants";
import { playOnEnter, prefersReducedMotion, useReveal } from "./useReveal";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export const CONTACT_EMAIL = "haricharan@parentvox.in";
export const LINKEDIN_URL = "https://www.linkedin.com/in/parentvox/";

// ── A day with ParentVox (parent's time next to the child's time) ──────────

// In Amma's day order. Hyderabad is 9½ hours ahead of New York (summer time).
const DAY = [
  { amma: "8:00 AM", you: "10:30 PM", to: "parent", text: "Medicine reminder at the exact time: Dolo 650 (1 tablet)" },
  { amma: "9:00 AM", you: "11:30 PM", to: "parent", text: "Good-morning voice note: “Did you sleep well? How are you feeling?”" },
  { amma: "2:00 PM", you: "4:30 AM", to: "parent", text: "Afternoon medicine. Not taken? One more reminder after 30 minutes." },
  { amma: "9:00 PM", you: "11:30 AM", to: "parent", text: "Night medicine, with Taken / Not yet / 🆘 buttons." },
  { amma: "4:30 AM", you: "7:00 PM", to: "you", text: "Your daily summary at the time you chose: mood, sleep and every medicine." },
  { amma: "Any time", you: "Any time", to: "you", text: "Instant alert if anything sounds wrong, then your emergency contacts, until someone answers." },
];

export function DayTimeline() {
  const root = useRef<HTMLElement>(null);
  const extra = useCallback((_s: Scope) => {
    if (prefersReducedMotion()) return;
    animate(".lp-day-progress", {
      scaleY: [0, 1],
      ease: "linear",
      autoplay: onScroll({ target: ".lp-day", enter: "bottom-=100 top", leave: "center center", sync: 0.5 }),
    });
  }, []);
  useReveal(root, extra);

  return (
    <section className="lp-section" ref={root}>
      <div className="lp-head" data-reveal>
        <span className="lp-eyebrow">A day with ParentVox</span>
        <h2>Gentle and predictable for them. Only what matters for you.</h2>
        <p>Example: Amma lives in Hyderabad, Rahul lives in New York.</p>
      </div>
      <div className="lp-day">
        <span className="lp-day-rail" aria-hidden><span className="lp-day-progress" /></span>
        <div className="lp-day-cols" data-reveal>
          <span>Amma&apos;s time</span>
          <span>Your time</span>
          <span />
        </div>
        {DAY.map((d) => (
          <div className={`lp-day-row ${d.to === "you" ? "lp-day-you" : ""}`} key={d.text} data-reveal>
            <strong>{d.amma}</strong>
            <span className="lp-day-you-time">{d.you}</span>
            <p>
              <span className="lp-tag">{d.to === "you" ? "To you" : "To Amma"}</span> {d.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ── For you / for your parent ───────────────────────────────────────────

export function ForBoth() {
  const root = useRef<HTMLElement>(null);
  useReveal(root);
  return (
    <section className="lp-section" ref={root}>
      <div className="lp-head" data-reveal>
        <span className="lp-eyebrow">Made for both of you</span>
        <h2>Simple for your parent. Reassuring for you.</h2>
      </div>
      <div className="lp-split">
        <article className="lp-split-card" data-reveal>
          <span className="lp-icon"><HeartHandshake size={20} /></span>
          <h3>For your parent</h3>
          <ul className="lp-checks">
            <li><Check size={16} /> Works on the WhatsApp they already use</li>
            <li><Check size={16} /> Warm voice notes in their own language</li>
            <li><Check size={16} /> Reply by speaking, or tap a big button</li>
            <li><Check size={16} /> Medicine reminders at their exact times</li>
            <li><Check size={16} /> 🆘 “I need help” button in every reminder</li>
            <li><Check size={16} /> Reply STOP any time</li>
          </ul>
        </article>
        <article className="lp-split-card lp-split-dark" data-reveal>
          <span className="lp-icon"><Users size={20} /></span>
          <h3>For you, wherever you live</h3>
          <ul className="lp-checks">
            <li><Check size={16} /> A daily summary at the time you choose</li>
            <li><Check size={16} /> Instant alerts, then your emergency contacts</li>
            <li><Check size={16} /> Your own dashboard: today&apos;s mood, sleep and medicines</li>
            <li><Check size={16} /> Change medicines, times and contacts yourself</li>
            <li><Check size={16} /> Both parents on one account</li>
            <li><Check size={16} /> Right times across countries and time zones</li>
          </ul>
        </article>
      </div>
    </section>
  );
}

// ── Safety band with number tickers ───────────────────────────────────────

const STATS = [
  { value: 11, suffix: "", label: "Indian languages" },
  { value: 30, suffix: " min", label: "Until a missed medicine is reminded again" },
  { value: 10, suffix: " min", label: "Between each step of an urgent alert" },
  { value: 112, suffix: "", label: "Always comes first in an emergency" },
];

export function SafetyBand() {
  const root = useRef<HTMLElement>(null);
  const extra = useCallback((_s: Scope) => {
    if (prefersReducedMotion()) return;
    root.current?.querySelectorAll<HTMLElement>(".lp-stat-num").forEach((el) => {
      const target = Number(el.dataset.value);
      const counter = { v: 0 };
      playOnEnter(root.current!, counter, {
        v: target,
        duration: 1600,
        ease: "outExpo",
        onUpdate: () => (el.textContent = String(Math.round(counter.v))),
      });
    });
  }, []);
  useReveal(root, extra);

  return (
    <section className="lp-section" id="safety" ref={root}>
      <div className="lp-safety">
        <div className="lp-safety-copy" data-reveal>
          <span className="lp-eyebrow lp-eyebrow-dark">Safety first</span>
          <h2>Built so no emergency is missed</h2>
          <p>
            Every reply is checked for danger signs, by AI and by a keyword safety net. ParentVox is a companion, not a
            medical service: in any emergency, always call 112 first.
          </p>
          <ul className="lp-checks lp-checks-dark">
            <li><ShieldCheck size={16} /> Falls, chest pain and “help” trigger an urgent alert</li>
            <li><BellRing size={16} /> Alerts escalate until someone taps “I&apos;m handling it”</li>
            <li><Phone size={16} /> Your parent&apos;s address and nearest hospital go with every alert</li>
          </ul>
        </div>
        <div className="lp-stats">
          {STATS.map((s) => (
            <div className="lp-stat" key={s.label} data-reveal>
              <strong>
                <span className="lp-stat-num" data-value={s.value}>{s.value}</span>
                {s.suffix}
              </strong>
              <small>{s.label}</small>
            </div>
          ))}
        </div>
      </div>

      <div className="lp-trust-grid">
        <article className="lp-trust-card" data-reveal>
          <UserCheck size={20} />
          <h3>Consent first</h3>
          <p>Your parent and every emergency contact agree on WhatsApp before we ever message them.</p>
        </article>
        <article className="lp-trust-card" data-reveal>
          <Lock size={20} />
          <h3>Private, never sold</h3>
          <p>Used only to care for your parent. Never sold, never used for ads. Delete it any time.</p>
        </article>
        <article className="lp-trust-card" data-reveal>
          <Smartphone size={20} />
          <h3>Official WhatsApp platform</h3>
          <p>Messages travel through the WhatsApp Business Platform. We follow India&apos;s DPDP Act, 2023.</p>
        </article>
      </div>
    </section>
  );
}

// ── FAQ ──────────────────────────────────────────────────────────────────

const FAQ = [
  ["Does my parent need a smartphone?", "They need WhatsApp on their phone. They only listen to voice notes and tap a button or reply by voice. No typing, no new app."],
  ["How do medicine reminders work?", "You enter each medicine with the exact time(s) your parent takes it. They get a reminder at each time with Taken / Not yet buttons. If it isn't marked as taken, we remind once more after 30 minutes. A missed critical medicine alerts you."],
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
  const root = useRef<HTMLElement>(null);
  useReveal(root);
  const onToggle = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
    const d = e.currentTarget;
    if (!d.open || prefersReducedMotion()) return;
    animate(d.querySelector("p")!, { opacity: [0, 1], y: [-6, 0], duration: 380, ease: "outQuad" });
  };
  return (
    <section className="lp-section" id="faq" ref={root}>
      <div className="lp-faq">
        <div className="lp-faq-side" data-reveal>
          <span className="lp-eyebrow">FAQ</span>
          <h2>Questions families ask</h2>
          <p>
            Can&apos;t find your answer? Write to us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        </div>
        <div className="lp-faq-list">
          {FAQ.map(([q, a]) => (
            <details className="lp-faq-item" key={q} onToggle={onToggle} data-reveal>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Final call to action + footer ────────────────────────────────────────

export function FinalCta() {
  const root = useRef<HTMLElement>(null);
  const extra = useCallback((_s: Scope) => {
    if (prefersReducedMotion()) return;
    playOnEnter(root.current!, ".lp-toast", { opacity: [0, 1], x: [30, 0], delay: stagger(350, { start: 300 }), duration: 700, ease: "outBack(1.4)" });
    animate(".lp-cta-glow", { x: [-40, 40], y: [-20, 20], duration: 7000, ease: "inOutSine", loop: true, alternate: true });
  }, []);
  useReveal(root, extra);

  return (
    <section className="lp-section" ref={root}>
      <div className="lp-cta">
        <span className="lp-cta-glow" aria-hidden />
        <div className="lp-cta-copy" data-reveal>
          <h2>Start caring from wherever you are</h2>
          <p>Five minutes to set up. Once your parent says yes, their first good-morning message arrives the next day.</p>
          <a href={appHref("/signup")} className="btn lp-btn-light lp-btn-lg">
            Start free for 2 weeks <ArrowRight size={18} />
          </a>
        </div>
        <div className="lp-toasts" aria-hidden>
          <div className="lp-toast"><span>✅</span><div><strong>Amma took her 9 PM medicine</strong><small>Metformin · 1 tablet</small></div></div>
          <div className="lp-toast"><span>📋</span><div><strong>Today&apos;s update is ready</strong><small>Mood: cheerful · Slept well</small></div></div>
          <div className="lp-toast"><span>🌅</span><div><strong>Good morning sent to Amma</strong><small>9:00 AM · in Telugu</small></div></div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="lp-footer">
      <div className="lp-footer-top">
        <div className="lp-footer-brand">
          <Brand />
          <p>Daily WhatsApp check-ins for parents living alone, in their own language.</p>
          <a className="lp-social" href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" aria-label="ParentVox on LinkedIn">
            <Linkedin size={18} /> Follow us on LinkedIn
          </a>
        </div>
        <nav className="lp-footer-cols" aria-label="Footer">
          <div>
            <strong>Product</strong>
            <a href="#how">How it works</a>
            <a href="#features">Features</a>
            <a href="#safety">Safety</a>
            <a href="#faq">FAQ</a>
          </div>
          <div>
            <strong>Account</strong>
            <a href={appHref("/signup")}>Sign up a parent</a>
            <a href={appHref("/login")}>Log in</a>
          </div>
          <div>
            <strong>Company</strong>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a href={`${API_URL}/privacy`}>Privacy policy</a>
            <a href={`${API_URL}/terms`}>Terms of service</a>
          </div>
        </nav>
      </div>
      <div className="lp-footer-bottom">
        <span>© {new Date().getFullYear()} ParentVox</span>
        <span>Not a medical or emergency service. In an emergency, call 112.</span>
      </div>
    </footer>
  );
}

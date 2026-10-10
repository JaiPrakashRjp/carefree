"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  BellRing,
  Clock,
  FileText,
  HeartHandshake,
  Lock,
  MessageCircle,
  Mic,
  Pill,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from "lucide-react";
import { appHref } from "@/lib/appUrl";
import { useRef } from "react";
import { LANGUAGES } from "@/lib/constants";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const FEATURES = [
  {
    icon: Mic,
    title: "Voice notes in their language",
    text: "A warm morning check-in as a WhatsApp voice note. They can reply by speaking. No typing needed.",
  },
  {
    icon: Pill,
    title: "Medicine check",
    text: "Simple “Taken / Not yet” buttons for each medicine time. A missed critical medicine is flagged to you.",
  },
  {
    icon: FileText,
    title: "Daily summary for you",
    text: "Every evening at 7 PM your time: mood, sleep, medicines and anything unusual, in one short message.",
  },
  {
    icon: BellRing,
    title: "Instant alerts",
    text: "A fall, chest pain or “I need help” alerts you right away, then your emergency contacts until someone responds.",
  },
  {
    icon: Clock,
    title: "No reply? We notice",
    text: "If your parent hasn't answered 4 hours after the morning check-in, we let you know.",
  },
  {
    icon: HeartHandshake,
    title: "Remembers what matters",
    text: "A grandchild's visit, a sore knee, a favourite programme. Every chat builds on the last one.",
  },
  {
    icon: MessageCircle,
    title: "Passes messages to you",
    text: "If your parent says “tell my son to call me”, we forward it to you immediately.",
  },
  {
    icon: Smartphone,
    title: "Nothing to install",
    text: "Works on the WhatsApp they already use. No new app, no login, no new phone.",
  },
];

const DAY = [
  { time: "9:00 AM", who: "Parent", text: "Morning check-in voice note: “Good morning! How did you sleep?” (you choose the time)" },
  { time: "2:00 PM", who: "Parent", text: "Afternoon medicine check, if they take medicines then" },
  { time: "7:00 PM", who: "You", text: "Your daily summary on WhatsApp" },
  { time: "8:30 PM", who: "Parent", text: "Night medicine check, if they take medicines then" },
  { time: "Any time", who: "You", text: "Instant alert if anything sounds wrong, then your emergency contacts every 10 minutes until someone taps “I'm handling it”" },
];

const FAQ = [
  {
    q: "Does my parent need a smartphone?",
    a: "They need WhatsApp on their phone. They only have to listen to voice notes and tap a button or send a voice reply. No typing, no new app.",
  },
  {
    q: "What happens if they don't reply?",
    a: "If there is no reply 4 hours after the morning check-in, we send you an alert so you can call them.",
  },
  {
    q: "Is ParentVox a medical or emergency service?",
    a: "No. ParentVox is a daily companion and check-in service. It does not give medical advice, and alerts depend on WhatsApp and network availability. In any emergency, always call 112 first.",
  },
  {
    q: "Which languages are supported?",
    a: `${LANGUAGES.join(", ")}. The check-ins, voice notes and replies are all in your parent's chosen language.`,
  },
  {
    q: "Does my parent have to agree?",
    a: "Yes. Before any daily message, we ask your parent for permission on WhatsApp. They can reply STOP at any time, and we tell you if they do. Emergency contacts also have to accept before we ever message them.",
  },
  {
    q: "Can I add both my parents?",
    a: "Yes. Sign up again with the same WhatsApp number and add your other parent. Each parent gets their own check-ins, and you get updates for both.",
  },
  {
    q: "Who can see the conversations?",
    a: "You get the summaries and alerts. Access to the full history is limited to authorised ParentVox staff, to keep the service safe. We never sell personal data or use it for advertising.",
  },
  {
    q: "How much does it cost?",
    a: "You can start free for 2 weeks. No payment details are needed to sign up.",
  },
];

export function Details() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) => {
        gsap.from(el.children, {
          y: 30,
          opacity: 0,
          duration: 0.6,
          stagger: 0.06,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 85%" },
        });
      });
    },
    { scope: root },
  );

  return (
    <div ref={root}>
      <section className="section" id="features">
        <h2>Everything your parent needs, nothing they have to learn</h2>
        <p className="sub">One WhatsApp chat that looks after them every day and keeps you in the loop.</p>
        <div className="feature-grid reveal">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div className="card feature-card" key={title}>
              <span className="step-icon">
                <Icon size={20} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section day-section">
        <h2>A day with ParentVox</h2>
        <p className="sub">Gentle, predictable and in their language. You hear only what matters.</p>
        <ol className="day-list reveal">
          {DAY.map((d) => (
            <li key={d.time}>
              <span className="day-time">{d.time}</span>
              <span className={`pill ${d.who === "You" ? "pill-sage" : ""}`}>{d.who === "You" ? "To you" : "To parent"}</span>
              <span className="day-text">{d.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <h2>Speaks their language</h2>
        <p className="sub">Your parent chooses. Every voice note and reply comes in that language.</p>
        <div className="lang-chips reveal">
          {LANGUAGES.map((l) => (
            <span className="lang-chip" key={l}>
              {l}
            </span>
          ))}
        </div>
      </section>

      <section className="section" id="privacy">
        <h2>Private and with consent</h2>
        <p className="sub">Your family&apos;s information is used only to care for your parent.</p>
        <div className="trust-grid reveal">
          <div className="card trust-card">
            <UserCheck size={20} />
            <h3>Consent first</h3>
            <p>Your parent and every emergency contact must agree on WhatsApp before we message them. STOP works any time.</p>
          </div>
          <div className="card trust-card">
            <Lock size={20} />
            <h3>Never sold</h3>
            <p>We do not sell personal data or use it for advertising. You can ask us to delete it at any time.</p>
          </div>
          <div className="card trust-card">
            <ShieldCheck size={20} />
            <h3>Built on trusted services</h3>
            <p>Messages travel through the official WhatsApp Business Platform. We follow India&apos;s DPDP Act, 2023.</p>
          </div>
        </div>
        <p className="legal-links">
          Read our <a href={`${API_URL}/privacy`}>Privacy Policy</a> and <a href={`${API_URL}/terms`}>Terms of Service</a>.
        </p>
      </section>

      <section className="section" id="faq">
        <h2>Questions families ask</h2>
        <p className="sub">
          Can&apos;t find your answer? Write to us at <a href="mailto:haricharan@parentvox.in">haricharan@parentvox.in</a>.
        </p>
        <div className="faq reveal">
          {FAQ.map(({ q, a }) => (
            <details className="faq-item" key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="cta-band">
          <div>
            <h2>Start caring from wherever you are</h2>
            <p>Five minutes to set up. Once your parent says yes, their first check-in arrives the next morning.</p>
          </div>
          <a href={appHref("/signup")} className="btn btn-primary">
            Start free for 2 weeks <ArrowRight size={18} />
          </a>
        </div>
      </section>
    </div>
  );
}

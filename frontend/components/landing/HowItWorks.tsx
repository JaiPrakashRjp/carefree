"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { BellRing, ClipboardList, Mic, Send } from "lucide-react";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const STEPS = [
  {
    icon: ClipboardList,
    title: "You fill one form",
    text: "Your parent's language, medicines, health and two emergency contacts. Takes 5 minutes.",
  },
  {
    icon: Mic,
    title: "We check in every morning",
    text: "A warm voice note in their language, plus simple buttons for medicines and help.",
  },
  {
    icon: Send,
    title: "You get a daily update",
    text: "Sleep, medicines, mood and anything unusual, in a short WhatsApp message.",
  },
  {
    icon: BellRing,
    title: "Instant alerts if needed",
    text: "Falls, pain or no reply? We alert you, then your contacts, until someone responds.",
  },
];

export function HowItWorks() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.from(".step-card", {
        y: 40,
        opacity: 0,
        duration: 0.7,
        stagger: 0.12,
        ease: "power3.out",
        scrollTrigger: { trigger: ".steps-grid", start: "top 80%" },
      });
      gsap.from(".safety", {
        y: 40,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
        scrollTrigger: { trigger: ".safety", start: "top 85%" },
      });
    },
    { scope: root },
  );

  return (
    <section className="section" id="how" ref={root}>
      <h2>How it works</h2>
      <p className="sub">Nothing to install for your parents. Everything happens on WhatsApp.</p>
      <div className="steps-grid">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <div className="card step-card" key={title}>
            <span className="step-num">0{i + 1}</span>
            <span className="step-icon">
              <Icon size={20} />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>

      <div className="safety" id="safety" style={{ marginTop: 32 }}>
        <div>
          <span className="pill" style={{ background: "rgba(255,255,255,0.1)", color: "#dfe6db" }}>
            Safety first
          </span>
          <h2 style={{ marginTop: 14 }}>Built so no emergency is missed</h2>
          <p style={{ color: "#cfd8cb", lineHeight: 1.6 }}>
            ParentVox is a companion, not a medical service. In any emergency, always call 112 first.
          </p>
        </div>
        <ul>
          <li>Every reply is checked for danger signs by AI and a keyword safety net.</li>
          <li>Urgent alerts go to you, then your emergency contacts, until someone replies &quot;OK&quot;.</li>
          <li>Our team is notified of every urgent alert during the beta.</li>
          <li>Your parent can reply STOP at any time.</li>
        </ul>
      </div>
    </section>
  );
}

"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowRight } from "lucide-react";
import { appHref } from "@/lib/appUrl";
import { useRef } from "react";
import { PhonePreview } from "./PhonePreview";

gsap.registerPlugin(useGSAP);

const HEADLINE = ["Your", "parents,", "checked", "on", "every", "day."];

const STATS = [
  { label: "Daily check-in", value: 1, suffix: " voice note" },
  { label: "Languages", value: 11, suffix: "+" },
  { label: "Emergency escalation", value: 10, suffix: " min" },
];

export function Hero() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".hero .pill", { y: 12, opacity: 0, duration: 0.5 })
        .from(".hero .word", { yPercent: 110, opacity: 0, duration: 0.7, stagger: 0.07 }, "-=0.2")
        .from(".hero .lead, .hero-cta, .hero-note", { y: 16, opacity: 0, duration: 0.6, stagger: 0.1 }, "-=0.4")
        .from(".hero .phone", { y: 40, opacity: 0, rotate: 2, duration: 0.9 }, "-=0.8");

      // Count-up stats
      gsap.utils.toArray<HTMLElement>(".stat-num").forEach((el) => {
        const target = Number(el.dataset.value);
        const counter = { v: 0 };
        gsap.to(counter, {
          v: target,
          duration: 1.4,
          delay: 0.6,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = Math.round(counter.v).toString();
          },
        });
      });
      gsap.from(".stats .card", { y: 24, opacity: 0, duration: 0.6, stagger: 0.1, delay: 0.5 });
    },
    { scope: root },
  );

  return (
    <div ref={root}>
      <section className="hero">
        <div>
          <span className="pill pill-sage">For families with parents living alone</span>
          <h1>
            {HEADLINE.map((w, i) => (
              <span key={i} style={{ display: "inline-block", overflow: "hidden", marginRight: "0.25em" }}>
                <span className={`word ${i >= 4 ? "accent" : ""}`}>{w}</span>
              </span>
            ))}
          </h1>
          <p className="lead">
            Every morning, ParentVox sends your mother or father a warm WhatsApp voice note in their own language. We
            listen to their reply, send you a short update, and alert you immediately if something is wrong.
          </p>
          <div className="hero-cta">
            <a href={appHref("/signup")} className="btn btn-primary">
              Start free for 2 weeks <ArrowRight size={18} />
            </a>
            <a href="#how" className="btn btn-soft">
              How it works
            </a>
          </div>
          <p className="hero-note">No app to install for your parents. Works on WhatsApp.</p>
        </div>
        <PhonePreview />
      </section>

      <section className="stats">
        {STATS.map((s) => (
          <div className="card" key={s.label}>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">
              <span className="stat-num" data-value={s.value}>
                0
              </span>
              {s.suffix}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

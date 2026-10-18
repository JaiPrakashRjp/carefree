"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { useSiteHome } from "@/lib/appUrl";
import { formatHHMM } from "@/lib/countries";
import { allParents, joinNames } from "@/lib/parents";
import type { SignupForm } from "@/lib/types";

gsap.registerPlugin(useGSAP);

export function SuccessView({ form }: { form: SignupForm }) {
  const home = useSiteHome();
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap
        .timeline({ defaults: { ease: "back.out(1.7)" } })
        .from(".success-badge", { scale: 0, rotate: -90, duration: 0.7 })
        .from(".success h1, .success p", { y: 14, opacity: 0, duration: 0.5, stagger: 0.08, ease: "power3.out" }, "-=0.3")
        .from(".next-item", { x: -16, opacity: 0, duration: 0.45, stagger: 0.1, ease: "power3.out" }, "-=0.2");
    },
    { scope: root },
  );

  const parents = allParents(form);
  const several = parents.length > 1;
  const name = joinNames(parents.map((p) => p.call_name || p.name));
  const steps = [
    several
      ? `We've sent ${name} each a WhatsApp message asking for permission. Please tell them it's coming from ParentVox.`
      : `We've sent ${name} a WhatsApp message asking for permission. Please tell them it's coming from ParentVox.`,
    "We've sent you a welcome message on WhatsApp. Tap \"Yes, send me updates\" so our updates can reach you.",
    "Your emergency contacts will get a message asking them to accept.",
    several
      ? "As soon as each of them agrees, their first good-morning message arrives the next day at the time you picked for them."
      : `Once ${name} agrees, the first good-morning message arrives the next day at ${formatHHMM(form.parent.checkin_time)} (${name}'s time).`,
    `You can change medicines and times any time in your dashboard. Log in with ${form.child.email.trim()}.`,
    "Save our WhatsApp number and allow it through Do Not Disturb so urgent alerts can reach you at night.",
  ];

  return (
    <div className="success" ref={root}>
      <div>
        <div className="success-badge">
          <Check size={40} strokeWidth={2.5} />
        </div>
        <h1>You&apos;re all set, {form.child.name.split(" ")[0]}!</h1>
        <p>ParentVox will now look after {name} every day and keep you updated on WhatsApp.</p>
        <div className="next-list">
          {steps.map((s, i) => (
            <div className="next-item" key={i}>
              <span className="next-dot">{i + 1}</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
        <div className="hero-cta">
          <Link href="/login" className="btn btn-primary">
            Go to your dashboard
          </Link>
          <a href={home} className="btn btn-soft">
            Back to home
          </a>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import type { SignupForm } from "@/lib/types";

gsap.registerPlugin(useGSAP);

export function SuccessView({ form }: { form: SignupForm }) {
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

  const name = form.parent.call_name || form.parent.name;
  const steps = [
    `We've sent ${name} a WhatsApp message asking for permission. Please tell them it's coming from ParentVox.`,
    "Your emergency contacts will get a message asking them to reply YES.",
    `Once ${name} agrees, the first check-in arrives tomorrow at ${form.parent.checkin_time} (India time).`,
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
        <Link href="/" className="btn btn-soft">
          Back to home
        </Link>
      </div>
    </div>
  );
}

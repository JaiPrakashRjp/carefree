"use client";

import { animate, createScope } from "animejs";
import { useEffect, useRef } from "react";
import { LANGUAGE_NATIVE, LANGUAGES } from "@/lib/constants";
import { prefersReducedMotion } from "./useReveal";

/** Endless, slow strip of the 11 languages in their own scripts. */
export function LanguageMarquee() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!root.current || prefersReducedMotion()) return;
    const scope = createScope({ root }).add(() => {
      animate(".lp-marquee-track", { x: ["0%", "-50%"], duration: 38000, ease: "linear", loop: true });
    });
    return () => scope.revert();
  }, []);

  const items = [...LANGUAGES, ...LANGUAGES]; // two copies → seamless loop at -50%
  return (
    <div className="lp-marquee" ref={root} aria-label={`Available in ${LANGUAGES.join(", ")}`}>
      <p className="lp-marquee-label">Speaks your parent&apos;s language</p>
      <div className="lp-marquee-mask">
        <div className="lp-marquee-track" aria-hidden>
          {items.map((l, i) => (
            <span className="lp-lang" key={i}>
              <strong>{LANGUAGE_NATIVE[l] ?? l}</strong>
              {LANGUAGE_NATIVE[l] !== l && <small>{l}</small>}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
export const CONTACT_EMAIL = "haricharan@parentvox.in";
export const LINKEDIN_URL = "https://www.linkedin.com/in/parentvox/";
export const INSTAGRAM_URL = "https://www.instagram.com/parentvox.in/";
export const PRIVACY_URL = `${API_URL}/privacy`;
export const TERMS_URL = `${API_URL}/terms`;

/** Fades and rises into view the first time it scrolls on screen. */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 40, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand", className)}>
      <span className="h-px w-6 bg-current" aria-hidden />
      {children}
    </span>
  );
}

/** Eyebrow + big title + one supporting line, used at the top of every section. */
export function SectionHeading({
  eyebrow, title, sub, center = true, dark = false,
}: { eyebrow: string; title: ReactNode; sub?: ReactNode; center?: boolean; dark?: boolean }) {
  return (
    <Reveal className={cn("max-w-2xl", center && "mx-auto text-center")}>
      <Eyebrow className={cn(dark && "text-brand-soft")}>{eyebrow}</Eyebrow>
      <h2 className={cn("mt-4 text-[32px] font-semibold leading-[1.1] tracking-tight sm:text-5xl", dark ? "text-white" : "text-foreground")}>
        {title}
      </h2>
      {sub && <p className={cn("mt-4 text-lg leading-relaxed", dark ? "text-white/70" : "text-muted-foreground")}>{sub}</p>}
    </Reveal>
  );
}

/** Small voice-note waveform (bars bounce like audio playing). */
export function Wave({ bars, className }: { bars: number[]; className?: string }) {
  return (
    <span className={cn("flex h-6 items-center gap-[3px]", className)} aria-hidden>
      {bars.map((h, i) => (
        <span
          key={i}
          className="pv-bar w-[3px] rounded-full bg-current"
          style={{ height: h, animationDelay: `${(i % 7) * 110}ms` }}
        />
      ))}
    </span>
  );
}

"use client";

import { motion, type MotionValue, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { Container, Eyebrow } from "./shared";

const TEXT =
  "Every night, thousands of kilometres away, the same quiet worry. Did Amma eat? Did Appa take his tablets? Are they okay? ParentVox checks on them every single day, and tells you.";
const HIGHLIGHT = new Set(["ParentVox", "every", "single", "day,"]);

function Word({ word, range, p }: { word: string; range: [number, number]; p: MotionValue<number> }) {
  const opacity = useTransform(p, range, [0.12, 1]);
  const y = useTransform(p, range, [6, 0]);
  return (
    <>
      <motion.span style={{ opacity, y }} className={HIGHLIGHT.has(word) ? "inline-block text-brand" : "inline-block"}>
        {word}
      </motion.span>{" "}
    </>
  );
}

/** A big statement whose words light up one by one as you scroll through it. */
export function Manifesto() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = TEXT.split(" ");
  return (
    <section className="py-16 sm:py-36">
      <Container>
        <div ref={ref} className="mx-auto max-w-5xl">
          <Eyebrow>Why we built ParentVox</Eyebrow>
          <p className="mt-6 text-3xl font-semibold leading-[1.2] tracking-tight sm:text-5xl lg:text-[56px]">
            {words.map((w, i) => (
              <Word key={i} word={w} p={scrollYProgress} range={[i / words.length, (i + 1) / words.length]} />
            ))}
          </p>
        </div>
      </Container>
    </section>
  );
}

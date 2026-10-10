"use client";

import { animate, type AnimationParams, createScope, onScroll, type Scope, stagger, type TargetsParam, utils } from "animejs";
import { type RefObject, useEffect } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Play an animation once, the first time `trigger` scrolls into view, and always let it finish
 * (scroll-linked autoplay pauses if you scroll past quickly, which can leave things half-faded).
 */
export function playOnEnter(trigger: HTMLElement | string, targets: TargetsParam, params: AnimationParams) {
  const anim = animate(targets, { ...params, autoplay: false });
  onScroll({ target: trigger, enter: "bottom-=80 top", repeat: false, onEnter: () => anim.play() });
  return anim;
}

/**
 * Scroll reveal for a section: every element with `data-reveal` fades and rises into view (staggered)
 * the first time the section scrolls in. `extra` adds section-specific animations inside the same scope,
 * so everything is cleaned up together when the page unmounts.
 */
export function useReveal(root: RefObject<HTMLElement | null>, extra?: (scope: Scope) => void) {
  useEffect(() => {
    if (!root.current) return;
    const reduced = prefersReducedMotion();
    const scope = createScope({ root }).add((self) => {
      const items = root.current!.querySelectorAll<HTMLElement>("[data-reveal]");
      if (items.length && !reduced) {
        utils.set(items, { opacity: 0, y: 28 }); // hidden until the section scrolls into view
        playOnEnter(root.current!, items, { opacity: [0, 1], y: [28, 0], duration: 800, delay: stagger(90), ease: "outExpo" });
      }
      if (extra && self) extra(self);
    });
    return () => scope.revert();
  }, [root, extra]);
}

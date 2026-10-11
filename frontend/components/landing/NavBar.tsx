"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { ArrowRight, Menu, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { appHref } from "@/lib/appUrl";
import { cn } from "@/lib/utils";

const LINKS = [
  ["#how", "How it works"],
  ["#features", "Features"],
  ["#safety", "Safety"],
  ["#faq", "FAQ"],
];

/** Floating pill menu: hides while you scroll down, comes back when you scroll up. Collapses to a menu on phones. */
export function NavBar() {
  const [hidden, setHidden] = useState(false);
  const [lifted, setLifted] = useState(false);
  const [open, setOpen] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    setLifted(y > 20);
    setHidden(y > 400 && y > prev && !open);
  });

  return (
    <motion.header
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: hidden ? -100 : 0, opacity: hidden ? 0 : 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-x-0 top-3 z-50 px-3 sm:top-4"
    >
      <div
        className={cn(
          "mx-auto max-w-5xl rounded-[28px] border transition-all duration-500",
          lifted || open ? "border-border/80 bg-white/80 shadow-lg shadow-black/5 backdrop-blur-xl" : "border-transparent bg-transparent",
        )}
      >
        <div className="flex h-14 items-center justify-between gap-3 pl-4 pr-2 sm:h-16 sm:pl-5">
          <a href="/" aria-label="ParentVox home" className="shrink-0">
            <Image src="/brand/parentvox-wordmark.png" alt="ParentVox" width={167} height={40} priority className="h-8 w-auto sm:h-9" />
          </a>
          <nav className="hidden items-center md:flex" aria-label="Main">
            {LINKS.map(([href, label]) => (
              <a key={href} href={href} className="rounded-full px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                {label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1.5">
            <Button asChild variant="ghost" className="hidden rounded-full sm:inline-flex">
              <a href={appHref("/login")}>Log in</a>
            </Button>
            <Button asChild className="group rounded-full px-5">
              <a href={appHref("/signup")}>
                Get started <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </a>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full md:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>

        <AnimatePresence>
          {open && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden md:hidden"
              aria-label="Mobile"
            >
              <div className="flex flex-col px-3 pb-3">
                {[...LINKS, [appHref("/login"), "Log in"]].map(([href, label]) => (
                  <a key={label} href={href} onClick={() => setOpen(false)} className="rounded-xl px-3 py-3 text-base font-medium hover:bg-muted">
                    {label}
                  </a>
                ))}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>
    </motion.header>
  );
}

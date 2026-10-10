"use client";

import { LogIn, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import { appHref } from "@/lib/appUrl";

const LINKS = [
  ["#how", "How it works"],
  ["#features", "Features"],
  ["#safety", "Safety"],
  ["#faq", "FAQ"],
];

/** Sticky top bar: transparent at the top, frosted once you scroll. Collapses to a menu on phones. */
export function NavBar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`lp-nav ${scrolled ? "lp-nav-scrolled" : ""} ${open ? "lp-nav-open" : ""}`}>
      <div className="lp-nav-inner">
        <Brand />
        <nav className="lp-nav-links" aria-label="Main">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)}>
              {label}
            </a>
          ))}
        </nav>
        <div className="lp-nav-actions">
          <a href={appHref("/login")} className="btn btn-ghost">
            <LogIn size={16} /> Log in
          </a>
          <a href={appHref("/signup")} className="btn btn-primary">
            Get started
          </a>
          <button
            type="button"
            className="lp-nav-toggle"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}

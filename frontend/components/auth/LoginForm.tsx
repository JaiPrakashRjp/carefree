"use client";

import { animate, createScope, stagger, utils } from "animejs";
import { ArrowLeft, Loader2, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { login } from "@/lib/auth";
import { useSiteHome } from "@/lib/appUrl";
import { familyLogin } from "@/lib/familyApi";

/**
 * One login for everyone: a ParentVox team account opens the admin dashboard,
 * a family account (the son / daughter who signed up) opens the family dashboard.
 */
async function signIn(email: string, password: string): Promise<"/admin" | "/family"> {
  try {
    await login(email, password);
    return "/admin";
  } catch (err) {
    // Server unreachable or team account locked: show that, don't fall through to the family login.
    if (err instanceof Error && /^(Could not reach|Too many attempts)/.test(err.message)) throw err;
  }
  await familyLogin(email, password); // throws "Incorrect email or password" if neither matches
  return "/family";
}

const UPDATES = [
  { icon: "🌅", title: "Good morning sent to Amma", sub: "9:00 AM · voice note in Telugu" },
  { icon: "✅", title: "Amma took her 2 PM medicine", sub: "BP syrup · 5 ml" },
  { icon: "📋", title: "Today's update is ready", sub: "Mood: cheerful · Slept well" },
];

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LoginForm() {
  const router = useRouter();
  const home = useSiteHome(); // "Back to home" → parentvox.in, not the app address
  const root = useRef<HTMLElement>(null);
  const card = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!root.current || reduced()) return;
    const scope = createScope({ root }).add(() => {
      utils.set(".auth-update", { opacity: 0 });
      animate(".auth-form-card", { opacity: [0, 1], y: [24, 0], duration: 700, ease: "outExpo" });
      animate(".auth-brand-copy > *", { opacity: [0, 1], y: [18, 0], duration: 700, delay: stagger(90, { start: 150 }), ease: "outExpo" });
      animate(".auth-update", { opacity: [0, 1], x: [-28, 0], duration: 700, delay: stagger(450, { start: 600 }), ease: "outBack(1.3)" });
      animate(".auth-glow", { x: [-50, 50], y: [-30, 30], scale: [1, 1.15], duration: 8000, ease: "inOutSine", loop: true, alternate: true });
    });
    return () => scope.revert();
  }, []);

  const shake = () => {
    if (card.current && !reduced()) animate(card.current, { x: [-10, 10, -6, 6, 0], duration: 420, ease: "inOutSine" });
  };

  return (
    <main className="auth-page" ref={root}>
      <aside className="auth-brand">
        <span className="auth-glow" aria-hidden />
        <div className="auth-brand-copy">
          <a href={home} aria-label="ParentVox home" className="auth-logo">
            <Image src="/brand/parentvox-logo-light.png" alt="ParentVox: Care for your parents, always" width={240} height={57} priority />
          </a>
          <h2>Your parents, looked after every single day.</h2>
          <p>
            Check today&apos;s update, change medicines and times, or manage your family, all from one place.
          </p>
        </div>
        <ul className="auth-updates" aria-label="Example updates">
          {UPDATES.map((u) => (
            <li className="auth-update" key={u.title}>
              <span className="auth-update-ic">{u.icon}</span>
              <div>
                <strong>{u.title}</strong>
                <small>{u.sub}</small>
              </div>
            </li>
          ))}
        </ul>
        <p className="auth-brand-foot">
          <ShieldCheck size={14} /> Private and consent-first. Not a medical service: in an emergency, call 112.
        </p>
      </aside>

      <section className="auth-form-wrap">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <form
          ref={card}
          className="auth-form-card"
          onSubmit={async (e) => {
            e.preventDefault();
            // Read straight from the form: browser autofill can fill the boxes without React seeing it.
            const data = new FormData(e.currentTarget);
            const formEmail = String(data.get("email") ?? "").trim();
            const formPassword = String(data.get("password") ?? "");
            if (!formEmail || !formPassword) {
              setError("Enter your email and password");
              shake();
              return;
            }
            setBusy(true);
            setError(null);
            try {
              router.replace(await signIn(formEmail, formPassword));
            } catch (err) {
              setError(err instanceof Error ? err.message : "Login failed");
              shake();
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="auth-head">
            <h1>Welcome back</h1>
            <p>Log in to see how your parent is doing, or to the ParentVox team dashboard.</p>
          </div>
          <Field label="Email">
            <Input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              required
            />
          </Field>
          <Field label="Password">
            <PasswordInput
              name="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          {error && (
            <div className="notice error" role="alert">
              {error}
            </div>
          )}
          <button className="btn btn-primary auth-submit" type="submit" disabled={busy} aria-busy={busy}>
            {busy ? <Loader2 size={17} className="spin" /> : <LogIn size={17} />} Log in
          </button>
          <div className="login-or" aria-hidden>
            <span>New to ParentVox?</span>
          </div>
          <Link href="/signup" className="btn btn-soft auth-submit">
            <UserPlus size={17} /> Sign up a parent
          </Link>
          <a href={home} className="auth-back">
            <ArrowLeft size={15} /> Back to home
          </a>
        </form>
      </section>
    </main>
  );
}

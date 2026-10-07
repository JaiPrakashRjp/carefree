"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowLeft, Loader2, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { login } from "@/lib/auth";

gsap.registerPlugin(useGSAP);

export function LoginForm() {
  const router = useRouter();
  const root = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useGSAP(() => {
    gsap.from(root.current, { y: 24, opacity: 0, duration: 0.6, ease: "power3.out" });
  });

  const shake = () => gsap.fromTo(root.current, { x: -8 }, { x: 0, duration: 0.4, ease: "elastic.out(1, 0.3)" });

  return (
    <main className="frame admin-login">
      <form
        ref={root}
        className="card login-card"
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
            await login(formEmail, formPassword);
            router.replace("/admin");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
            shake();
          } finally {
            setBusy(false);
          }
        }}
      >
        <Brand />
        <h1>Team login</h1>
        <p>Sign in to see families and their conversations.</p>
        <Field label="Email">
          <Input
            name="email"
            type="email"
            autoComplete="username"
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
        <button className="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? <Loader2 size={16} className="spin" /> : <LogIn size={16} />} Sign in
        </button>
        <Link href="/" className="btn btn-ghost">
          <ArrowLeft size={16} /> Back to home
        </Link>
      </form>
    </main>
  );
}

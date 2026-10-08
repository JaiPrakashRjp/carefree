"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ArrowLeft, Loader2, LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { login } from "@/lib/auth";
import { familyLogin } from "@/lib/familyApi";

gsap.registerPlugin(useGSAP);

/**
 * One login for everyone: a ParentVox team account opens the admin dashboard,
 * a family account (the son / daughter who signed up) opens the family dashboard.
 */
async function signIn(email: string, password: string): Promise<"/admin" | "/family"> {
  try {
    await login(email, password);
    return "/admin";
  } catch (err) {
    // Server unreachable: no point trying the family login.
    if (err instanceof Error && err.message.startsWith("Could not reach")) throw err;
  }
  await familyLogin(email, password); // throws "Incorrect email or password" if neither matches
  return "/family";
}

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
            router.replace(await signIn(formEmail, formPassword));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
            shake();
          } finally {
            setBusy(false);
          }
        }}
      >
        <Brand variant="full" />
        <h1>Welcome back</h1>
        <p>Log in to see how your parent is doing, or to the ParentVox team dashboard.</p>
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
          {busy ? <Loader2 size={16} className="spin" /> : <LogIn size={16} />} Log in
        </button>
        <div className="login-or" aria-hidden>
          <span>or</span>
        </div>
        <Link href="/signup" className="btn btn-soft">
          <UserPlus size={16} /> Sign up a parent
        </Link>
        <Link href="/" className="btn btn-ghost">
          <ArrowLeft size={16} /> Back to home
        </Link>
      </form>
    </main>
  );
}

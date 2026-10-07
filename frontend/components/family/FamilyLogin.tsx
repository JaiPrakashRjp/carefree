"use client";

import { ArrowLeft, Loader2, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Brand } from "@/components/ui/Brand";
import { Field, Input, PasswordInput } from "@/components/ui/Field";
import { familyLogin } from "@/lib/familyApi";

export function FamilyLogin() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <main className="frame admin-login">
      <form
        className="card login-card"
        onSubmit={async (e) => {
          e.preventDefault();
          // Read straight from the form: browser autofill can fill the boxes without React seeing it.
          const data = new FormData(e.currentTarget);
          const email = String(data.get("email") ?? "").trim();
          const password = String(data.get("password") ?? "");
          if (!email || !password) return setError("Enter your email and password");
          setBusy(true);
          setError(null);
          try {
            await familyLogin(email, password);
            router.replace("/family");
          } catch (err) {
            setError(err instanceof Error ? err.message : "Login failed");
            setBusy(false);
          }
        }}
      >
        <Brand />
        <div>
          <h1>Welcome back</h1>
          <p>See how your parent is doing and change their medicines or message times.</p>
        </div>
        <Field label="Email">
          <Input name="email" type="email" autoComplete="username" autoFocus required />
        </Field>
        <Field label="Password">
          <PasswordInput name="password" autoComplete="current-password" required />
        </Field>
        {error && (
          <div className="notice error" role="alert">
            {error}
          </div>
        )}
        <button className="btn btn-primary" type="submit" disabled={busy} aria-busy={busy}>
          {busy ? <Loader2 size={16} className="spin" /> : <LogIn size={16} />} Log in
        </button>
        <p className="login-alt">
          New here? <Link href="/signup">Sign up your parent</Link>
        </p>
        <Link href="/" className="btn btn-ghost">
          <ArrowLeft size={16} /> Back to home
        </Link>
      </form>
    </main>
  );
}

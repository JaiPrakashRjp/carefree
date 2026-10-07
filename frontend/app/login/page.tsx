import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Log in: ParentVox", robots: { index: false } };

export default function LoginPage() {
  return <LoginForm />;
}

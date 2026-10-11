import type { Metadata } from "next";
import { SignupWizard } from "@/components/signup/SignupWizard";

export const metadata: Metadata = { title: "Sign up: ParentVox", robots: { index: false } };

export default function SignupPage() {
  return <SignupWizard />;
}

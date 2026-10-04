import type { Metadata } from "next";
import { SignupWizard } from "@/components/signup/SignupWizard";

export const metadata: Metadata = { title: "Sign up: Alongside" };

export default function SignupPage() {
  return <SignupWizard />;
}

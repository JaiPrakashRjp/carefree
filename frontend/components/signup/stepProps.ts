import type { Errors } from "@/lib/validation";
import type { SignupForm } from "@/lib/types";

export interface StepProps {
  form: SignupForm;
  update: (fn: (draft: SignupForm) => SignupForm) => void;
  errors: Errors;
}

import type { Metadata } from "next";
import { FamilyLogin } from "@/components/family/FamilyLogin";

export const metadata: Metadata = { title: "Family login: ParentVox", robots: { index: false } };

export default function FamilyLoginPage() {
  return <FamilyLogin />;
}

import type { Metadata } from "next";
import { FamilyDashboard } from "@/components/family/FamilyDashboard";

export const metadata: Metadata = { title: "My family: ParentVox", robots: { index: false } };

export default function FamilyPage() {
  return <FamilyDashboard />;
}

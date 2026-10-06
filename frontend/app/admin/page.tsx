import type { Metadata } from "next";
import { AdminConsole } from "@/components/admin/AdminConsole";

export const metadata: Metadata = { title: "Conversations: ParentVox", robots: { index: false } };

export default function AdminPage() {
  return <AdminConsole />;
}

"use client";

import { Loader2, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import type { FamilyDetail } from "@/lib/adminApi";
import { FamilyAuthError, familyLogout, fetchMyFamily, getFamilyToken } from "@/lib/familyApi";
import { ContactsCard, MedicinesCard, MessagesCard, MySettingsCard, ScheduleCard, TodayCard } from "./DashboardCards";

export function FamilyDashboard() {
  const router = useRouter();
  const [family, setFamily] = useState<FamilyDetail | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** Any call that fails with an expired login sends the person back to the login page. */
  const onError = useCallback(
    (err: unknown) => {
      if (err instanceof FamilyAuthError) router.replace("/family/login");
      else setError(err instanceof Error ? err.message : "Something went wrong");
    },
    [router],
  );

  const load = useCallback(() => {
    fetchMyFamily()
      .then((f) => {
        setFamily(f);
        setParentId((id) => id ?? f.parents[0]?.id ?? null);
      })
      .catch(onError);
  }, [onError]);

  useEffect(() => {
    if (!getFamilyToken()) return router.replace("/family/login");
    load();
    const timer = setInterval(load, 60_000); // keep "today" fresh while the page is open
    return () => clearInterval(timer);
  }, [load, router]);

  if (!family) {
    return (
      <main className="frame admin-login">
        {error ? <div className="notice error">{error}</div> : <Loader2 className="spin" />}
      </main>
    );
  }

  const parent = family.parents.find((p) => p.id === parentId) ?? family.parents[0];
  const cardProps = { family, onSaved: setFamily, onError };

  return (
    <main className="family-page">
      <header className="family-top">
        <Brand />
        <div className="family-hello">
          <span>Hi {family.child_name.split(" ")[0]} 👋</span>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => {
              familyLogout();
              router.replace("/family/login");
            }}
          >
            <LogOut size={15} /> Log out
          </button>
        </div>
      </header>

      {family.parents.length > 1 && (
        <nav className="seg family-tabs" aria-label="Choose parent">
          {family.parents.map((p) => (
            <button key={p.id} className={p.id === parent.id ? "on" : ""} onClick={() => setParentId(p.id)}>
              {p.call_name}
            </button>
          ))}
        </nav>
      )}

      {error && (
        <div className="notice error family-error" role="alert">
          {error}
          <button className="btn btn-ghost btn-sm" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {parent ? (
        <div className="family-grid">
          <TodayCard family={family} parent={parent} />
          <ScheduleCard {...cardProps} parent={parent} />
          <MedicinesCard {...cardProps} parent={parent} />
          <ContactsCard {...cardProps} />
          <MySettingsCard {...cardProps} />
          <MessagesCard parent={parent} onError={onError} />
        </div>
      ) : (
        <p className="empty">No parent on this account yet.</p>
      )}
    </main>
  );
}

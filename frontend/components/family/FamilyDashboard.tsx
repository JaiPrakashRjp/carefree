"use client";

import { motion } from "framer-motion";
import { AlarmClock, HeartPulse, Loader2, LogOut, MessageSquare, Pill, Plus, RefreshCw, Settings, UserRound, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import type { FamilyDetail } from "@/lib/adminApi";
import { FamilyAuthError, familyLogout, fetchMyFamily, getFamilyToken } from "@/lib/familyApi";
import { joinNames, MAX_PARENTS } from "@/lib/parents";
import { ADD_STEPS, AddParentPanel } from "./AddParentPanel";
import { ContactsCard, MedicinesCard, MessagesCard, MySettingsCard, Overview, ParentDetailsCard, ParentsAtAGlance, ScheduleCard } from "./DashboardCards";

export type FamilyTab = "overview" | "parent" | "medicines" | "morning" | "contacts" | "messages" | "settings";

const TABS: { id: FamilyTab; label: string; icon: typeof Pill }[] = [
  { id: "overview", label: "Overview", icon: HeartPulse },
  { id: "parent", label: "Parent details", icon: UserRound },
  { id: "medicines", label: "Medicines", icon: Pill },
  { id: "morning", label: "Good morning", icon: AlarmClock },
  { id: "contacts", label: "Emergency contacts", icon: Users },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
];

const STATUS_PILL = { active: "pill-green", awaiting_consent: "pill-orange", stopped: "pill-sage" } as const;
const STATUS_TEXT = { active: "Active", awaiting_consent: "Waiting for Yes", stopped: "Paused" } as const;

/** Family dashboard: the same layout as the team dashboard (sidebar + header + content), one section per tab. */
export function FamilyDashboard() {
  const router = useRouter();
  const [family, setFamily] = useState<FamilyDetail | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [tab, setTab] = useState<FamilyTab>("overview");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [adding, setAdding] = useState(false); // "Add a parent" form open
  const [addStep, setAddStep] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const logout = useCallback(() => {
    familyLogout();
    router.replace("/login");
  }, [router]);

  /** Any call that fails with an expired login sends the person back to the login page. */
  const onError = useCallback(
    (err: unknown) => {
      if (err instanceof FamilyAuthError) router.replace("/login");
      else setError(err instanceof Error ? err.message : "Something went wrong");
    },
    [router],
  );

  const load = useCallback(() => {
    setLoading(true);
    fetchMyFamily()
      .then((f) => {
        setFamily(f);
        setParentId((id) => id ?? f.parents[0]?.id ?? null);
      })
      .catch(onError)
      .finally(() => setLoading(false));
  }, [onError]);

  useEffect(() => {
    if (!getFamilyToken()) return router.replace("/login");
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
  const first = family.child_name.split(" ")[0];
  const several = family.parents.length > 1;
  const canAdd = family.parents.length < MAX_PARENTS;

  const startAdd = () => {
    setAdding(true);
    setAddStep(0);
    setNotice(null);
  };
  const removed = (f: FamilyDetail, name: string) => {
    setFamily(f);
    setParentId(f.parents[0]?.id ?? null);
    setTab("overview");
    setNotice(`${name} has been removed. ParentVox will not message ${name} any more.`);
  };
  const added = (f: FamilyDetail, newId: string | undefined, name: string) => {
    setFamily(f);
    if (newId) setParentId(newId);
    setAdding(false);
    setTab("overview");
    setNotice(`${name} is added. We've sent ${name} a WhatsApp message asking for permission; daily messages start once ${name} says Yes.`);
  };

  const heading: Record<FamilyTab, { title: string; sub: string }> = parent
    ? {
        overview: several
          ? { title: `${joinNames(family.parents.map((p) => p.call_name))} today`, sub: "Everyone at a glance. Tap a parent to see their full day below." }
          : { title: `${parent.call_name} today`, sub: `${parent.name} · ${parent.language} · ${parent.whatsapp}` },
        parent: { title: `${parent.call_name}'s details`, sub: "Name, language, address and health. Changes apply from the next message." },
        medicines: { title: "Medicines", sub: `A reminder at each time, ${parent.call_name}'s time. Not taken? Two more reminders, 10 minutes apart, then you're alerted.` },
        morning: { title: "Good morning message", sub: `A warm voice note to ${parent.call_name} every day.` },
        contacts: { title: "Emergency contacts", sub: "Alerted in this order if you don't respond. New contacts get a WhatsApp invite to accept." },
        messages: { title: "Messages", sub: `What ${parent.call_name} said and what ParentVox replied.` },
        settings: { title: "Your settings", sub: family.email ?? "Your details, daily summary, time zone and password." },
      }
    : Object.fromEntries(TABS.map((t) => [t.id, { title: t.label, sub: "" }])) as Record<FamilyTab, { title: string; sub: string }>;

  return (
    <main className="frame">
      <aside className="sidebar admin-side fam-side">
        <Brand variant="dark" />

        <ul className="side-steps">
          {TABS.map((t) => (
            <li key={t.id}>
              <button className={`side-step tab-btn ${tab === t.id && !adding ? "active" : ""}`} onClick={() => { setTab(t.id); setAdding(false); }}>
                {tab === t.id && !adding && <motion.span layoutId="family-tab" className="active-bg" />}
                <t.icon size={18} />
                <span>{t.label}</span>
              </button>
            </li>
          ))}
        </ul>

        {(family.parents.length > 0 || canAdd) && (
          <div className="fam-parents">
            <div className="side-head">
              <span>{family.parents.length > 1 ? "Your parents" : "Your parent"}</span>
            </div>
            {family.parents.map((p) => {
              const on = p.id === parent?.id && !adding;
              return (
                <button key={p.id} className={`side-step parent-item fam-parent ${on ? "active" : ""}`} onClick={() => { setParentId(p.id); setAdding(false); }}>
                  {on && <motion.span layoutId="family-parent" className="active-bg" />}
                  <span className="fam-avatar">{p.call_name.slice(0, 1).toUpperCase()}</span>
                  <span className="parent-name">{p.call_name}</span>
                  <span className={`pill ${STATUS_PILL[p.status]}`}>{STATUS_TEXT[p.status]}</span>
                </button>
              );
            })}
            {canAdd && (
              <button className={`side-step fam-add ${adding ? "active" : ""}`} onClick={startAdd}>
                <Plus size={16} /> Add a parent
              </button>
            )}
          </div>
        )}

        <div className="me-card">
          <div>
            <strong>Hi {first} 👋</strong>
            <span>{family.email ?? family.whatsapp}</span>
          </div>
          <button className="icon-ghost" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <section className="wizard">
        <header className="wizard-head">
          <div>
            <h1>{adding ? ADD_STEPS[addStep].title : heading[tab].title}</h1>
            {adding ? (
              <p>Step {addStep + 1} of {ADD_STEPS.length} · {ADD_STEPS[addStep].sub} Your details and emergency contacts are already saved.</p>
            ) : (
              heading[tab].sub && <p>{heading[tab].sub}</p>
            )}
          </div>
          {tab !== "messages" && !adding && ( // the Messages tab has its own Refresh, next to the conversation
            <div className="nav-actions">
              <button className="btn btn-soft" onClick={load} disabled={loading}>
                <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh
              </button>
            </div>
          )}
        </header>

        <div className="wizard-body fam-body">
          {error && (
            <div className="notice error fam-error" role="alert">
              <span>{error}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setError(null)}>Dismiss</button>
            </div>
          )}

          {notice && !adding && (
            <div className="notice sage fam-error" role="status">
              <span>✅ {notice}</span>
              <button className="btn btn-ghost btn-sm" onClick={() => setNotice(null)}>OK</button>
            </div>
          )}

          {adding ? (
            <AddParentPanel family={family} step={addStep} onStep={setAddStep} onDone={added} onCancel={() => setAdding(false)} />
          ) : !parent ? (
            <p className="empty">No parent on this account yet.</p>
          ) : (
            <motion.div key={`${tab}-${parent.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="fam-content">
              {tab === "overview" && several && <ParentsAtAGlance family={family} selectedId={parent.id} onSelect={setParentId} />}
              {tab === "overview" && several && (
                <h2 className="glance-title">
                  {parent.call_name}&apos;s day <small>{parent.name} · {parent.language} · {parent.whatsapp}</small>
                </h2>
              )}
              {tab === "overview" && <Overview family={family} parent={parent} onOpen={setTab} />}
              {tab === "parent" && <ParentDetailsCard {...cardProps} parent={parent} onRemoved={removed} />}
              {tab === "medicines" && <MedicinesCard {...cardProps} parent={parent} />}
              {tab === "morning" && <ScheduleCard {...cardProps} parent={parent} />}
              {tab === "contacts" && <ContactsCard {...cardProps} />}
              {tab === "messages" && <MessagesCard parent={parent} onError={onError} />}
              {tab === "settings" && <MySettingsCard {...cardProps} />}
            </motion.div>
          )}
        </div>
      </section>
    </main>
  );
}

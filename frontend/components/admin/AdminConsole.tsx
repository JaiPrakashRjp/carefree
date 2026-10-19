"use client";

import { motion } from "framer-motion";
import { AlertTriangle, ArrowLeft, Bot, ClipboardList, Coins, Loader2, LogOut, MessagesSquare, PanelLeftClose, PanelLeftOpen, RefreshCw, Send, Shield, Table, Trash2, UserCog } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Brand } from "@/components/ui/Brand";
import {
  type ConversationOut,
  type FamilyOut,
  fetchFamilies,
  fetchFamilyConversation,
  fetchParentConversation,
  fetchFamilyDays,
  fetchParentDays,
  type ConversationDay,
  deleteFamily,
  deleteParent,
  type ParentBrief,
  resendInvites,
} from "@/lib/adminApi";
import { AuthError, clearToken, fetchMe, getToken, ROLE_LABEL, type StaffUser } from "@/lib/auth";
import { ChangePassword } from "./ChangePassword";
import { ConversationView } from "./ConversationView";
import { dayLabel } from "@/lib/days";
import { FamilyDetails } from "./FamilyDetails";
import { TeamPanel } from "./TeamPanel";
import { UsagePanel } from "./UsagePanel";
import { FamiliesTable } from "./FamiliesTable";
import { inr, tokens, usd } from "@/lib/money";

const COLLAPSE_KEY = "parentvox_admin_sidebar_collapsed";

type Tab = "all" | "usage" | "team" | "account";
type Selection = { type: "parent"; id: string } | { type: "family"; id: string };
type PendingDelete = { kind: "family"; family: FamilyOut } | { kind: "parent"; family: FamilyOut; parent: ParentBrief };

export function AdminConsole() {
  const router = useRouter();
  const [me, setMe] = useState<StaffUser | null>(null);
  const [tab, setTab] = useState<Tab>("all");
  const [families, setFamilies] = useState<FamilyOut[]>([]);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [convo, setConvo] = useState<ConversationOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null); // super admin: waiting for "Yes, delete"
  const [deleting, setDeleting] = useState(false);
  const [view, setView] = useState<"conversation" | "details">("conversation");
  const [days, setDays] = useState<ConversationDay[]>([]);
  const [day, setDay] = useState<string>(""); // "" = all days
  const [collapsed, setCollapsed] = useState(false); // sidebar shrunk to an icon bar (remembered per browser)

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {}
  }, []);

  const toggleSidebar = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };

  const logout = useCallback(() => {
    clearToken();
    router.replace("/login");
  }, [router]);

  /** Any 401 from the API means the session ended: go back to login. */
  const onAuthError = useCallback(
    (e: unknown) => {
      if (e instanceof AuthError) logout();
    },
    [logout],
  );

  const handle = useCallback(
    (e: unknown) => {
      onAuthError(e);
      setError(e instanceof Error ? e.message : "Something went wrong");
    },
    [onAuthError],
  );

  useEffect(() => {
    if (!getToken()) return logout();
    fetchMe().then(setMe).catch(handle);
  }, [logout, handle]);

  const loadFamilies = useCallback(async () => {
    setError(null);
    try {
      setFamilies(await fetchFamilies());
    } catch (e) {
      handle(e);
    }
  }, [handle]);

  const loadConversation = useCallback(async () => {
    if (!selected) return;
    setLoading(true);
    setError(null);
    try {
      const [c, d] = await Promise.all([
        selected.type === "parent" ? fetchParentConversation(selected.id, undefined, day || undefined) : fetchFamilyConversation(selected.id, undefined, day || undefined),
        selected.type === "parent" ? fetchParentDays(selected.id) : fetchFamilyDays(selected.id),
      ]);
      setConvo(c);
      setDays(d);
    } catch (e) {
      handle(e);
    } finally {
      setLoading(false);
    }
  }, [selected, day, handle]);

  const resend = async () => {
    if (selected?.type !== "parent") return;
    setLoading(true);
    setNotice(null);
    try {
      const r = await resendInvites(selected.id);
      setNotice(
        r.failed
          ? `${r.sent} sent, ${r.failed} not delivered. Templates may still be waiting for Meta approval.`
          : `${r.sent} message(s) sent.`,
      );
      await loadConversation();
    } catch (e) {
      handle(e);
    } finally {
      setLoading(false);
    }
  };

  const loadOlder = async () => {
    if (!selected || !convo?.messages.length) return;
    const before = convo.messages[0].created_at;
    try {
      const older =
        selected.type === "parent"
          ? await fetchParentConversation(selected.id, before, day || undefined)
          : await fetchFamilyConversation(selected.id, before, day || undefined);
      setConvo({ ...older, messages: [...older.messages, ...convo.messages] });
    } catch (e) {
      handle(e);
    }
  };

  useEffect(() => {
    if (me) loadFamilies();
  }, [me, loadFamilies]);

  useEffect(() => {
    loadConversation();
  }, [loadConversation]);

  /** From the families table: open that parent's (or the whole family's) conversation on the same page. */
  const openFromTable = (s: Selection) => {
    setConvo(null);
    setDays([]);
    setNotice(null);
    setSelected(s);
    setDay("");
    setView("conversation");
  };

  /** Super admin confirmed in the warning box: delete for good, then refresh the table. */
  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    try {
      if (pendingDelete.kind === "family") {
        await deleteFamily(pendingDelete.family.id);
        setNotice(`${pendingDelete.family.child_name}'s family was deleted.`);
      } else {
        await deleteParent(pendingDelete.parent.id);
        setNotice(`${pendingDelete.parent.call_name} (${pendingDelete.parent.name}) was deleted.`);
      }
      setPendingDelete(null);
      await loadFamilies();
    } catch (e) {
      setPendingDelete(null);
      handle(e);
    } finally {
      setDeleting(false);
    }
  };

  /** Back to the families table. */
  const backToTable = () => {
    setSelected(null);
    setConvo(null);
    setDays([]);
    setNotice(null);
    setError(null);
  };

  if (!me) {
    return (
      <main className="frame admin-login">
        {error ? <div className="notice error">{error}</div> : <Loader2 className="spin" />}
      </main>
    );
  }

  const selectedFamilyId =
    selected?.type === "family"
      ? selected.id
      : families.find((f) => f.parents.some((p) => p.id === selected?.id))?.id;

  const tabs: { id: Tab; label: string; icon: typeof Table; show: boolean }[] = [
    { id: "all", label: "All conversations", icon: Table, show: true },
    { id: "usage", label: "AI usage", icon: Coins, show: true },
    { id: "team", label: "Team", icon: Shield, show: me.role === "super_admin" },
    { id: "account", label: "My account", icon: UserCog, show: true },
  ];

  // AI tokens and cost of the messages on screen (each AI-made message carries its Gemini calls).
  const aiCalls = convo?.messages.flatMap((m) => m.ai_calls ?? []) ?? [];
  const aiSum = (f: (c: (typeof aiCalls)[number]) => number) => aiCalls.reduce((s, c) => s + f(c), 0);

  const title = convo
    ? convo.parent
      ? `${convo.parent.call_name} · ${convo.parent.name}`
      : `${convo.family.child_name}'s family (everything)`
    : "Loading…";

  return (
    <main className="frame">
      <aside className={`sidebar admin-side ${collapsed ? "collapsed" : ""}`}>
        <div className="side-top">
          <Brand variant="dark" />
          <button
            className="icon-ghost side-toggle"
            onClick={toggleSidebar}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
          </button>
        </div>
        <ul className="side-steps">
          {tabs
            .filter((t) => t.show)
            .map((t) => (
              <li key={t.id}>
                <button className={`side-step tab-btn ${tab === t.id ? "active" : ""}`} onClick={() => { if (t.id === "all") backToTable(); setTab(t.id); }} title={collapsed ? t.label : undefined}>
                  {tab === t.id && <motion.span layoutId="admin-tab" className="active-bg" />}
                  <t.icon size={18} />
                  <span>{t.label}</span>
                </button>
              </li>
            ))}
        </ul>

        <div className="me-card" title={collapsed ? `${me.name} · ${me.email} · ${ROLE_LABEL[me.role]}` : undefined}>
          <div className="me-text">
            <strong>{me.name}</strong>
            <span className="me-email" title={me.email}>{me.email}</span>
            <span className="me-role">{ROLE_LABEL[me.role]}</span>
          </div>
          <button className="icon-ghost" onClick={logout} aria-label="Log out" title="Log out">
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <section className="wizard">
        {tab === "all" && selected && (
          <>
            <header className="wizard-head">
              <div>
                <button className="btn btn-ghost btn-sm back-link" onClick={backToTable}>
                  <ArrowLeft size={15} /> All families
                </button>
                <h1>{title}</h1>
                {convo && (
                  <p>
                    {convo.parent
                      ? `${convo.parent.language} · ${convo.parent.whatsapp} · Family of ${convo.family.child_name} (${convo.family.whatsapp})`
                      : `${convo.family.parents.length} parent(s) · ${convo.family.whatsapp}`}
                  </p>
                )}
              </div>
              {selected && (
                <div className="nav-actions">
                  <div className="seg">
                    <button className={view === "conversation" ? "on" : ""} onClick={() => setView("conversation")}>
                      <MessagesSquare size={15} /> Conversation
                    </button>
                    <button className={view === "details" ? "on" : ""} onClick={() => setView("details")}>
                      <ClipboardList size={15} /> Details
                    </button>
                  </div>
                  {convo?.parent?.status === "awaiting_consent" && (
                    <button className="btn btn-primary" onClick={resend} disabled={loading} title="Send the consent request and contact invites again">
                      <Send size={16} /> Resend consent
                    </button>
                  )}
                  {view === "conversation" && (
                    <select
                      aria-label="Show messages from"
                      className="select select-sm day-select"
                      value={day}
                      onChange={(e) => setDay(e.target.value)}
                    >
                      <option value="">📅 All days</option>
                      {days.map((d) => (
                        <option key={d.day} value={d.day}>
                          📅 {dayLabel(d.day)} ({d.count})
                        </option>
                      ))}
                    </select>
                  )}
                  <button className="btn btn-soft" onClick={loadConversation} disabled={loading}>
                    <RefreshCw size={16} className={loading ? "spin" : ""} /> Refresh
                  </button>
                </div>
              )}
            </header>
            <div className="wizard-body convo-body">
              {error && <div className="notice error">{error}</div>}
              {notice && <div className="notice sage" style={{ marginBottom: 16 }}>{notice}</div>}
              {view === "details" && selectedFamilyId && (
                <FamilyDetails
                  familyId={selectedFamilyId}
                  focusParentId={selected.type === "parent" ? selected.id : undefined}
                  onAuthError={onAuthError}
                />
              )}
              {view === "conversation" && aiCalls.length > 0 && (
                <div className="ai-summary">
                  <Bot size={16} />
                  <span>
                    <strong>AI {day ? `on ${dayLabel(day)}` : "in these messages"}:</strong> {aiCalls.length} calls · In{" "}
                    {tokens(aiSum((c) => c.text_in_tokens + c.audio_in_tokens))} · Out {tokens(aiSum((c) => c.out_tokens))} ·{" "}
                    <strong>{usd(aiSum((c) => c.cost_usd))}</strong> ({inr(aiSum((c) => c.cost_inr))})
                  </span>
                </div>
              )}
              {view === "conversation" && convo && <ConversationView messages={convo.messages} />}
              {view === "conversation" && convo?.has_more && (
                <button className="add-btn" onClick={loadOlder} style={{ marginTop: 16, width: "100%" }}>
                  Load older messages
                </button>
              )}
            </div>
          </>
        )}

        {tab === "all" && !selected && (
          <>
            <header className="wizard-head">
              <div>
                <h1>All conversations</h1>
                <p>All {families.length} families. Tap a parent to open their conversation, or a family name for the whole family.</p>
              </div>
            </header>
            <div className="wizard-body">
              {error && <div className="notice error">{error}</div>}
              {notice && (
                <div className="notice sage fam-error" role="status">
                  <span>✅ {notice}</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => setNotice(null)}>OK</button>
                </div>
              )}
              <FamiliesTable
                families={families}
                onOpenFamily={(id) => openFromTable({ type: "family", id })}
                onOpenParent={(id) => openFromTable({ type: "parent", id })}
                onRefresh={loadFamilies}
                canDelete={me.role === "super_admin"}
                onDeleteFamily={(family) => setPendingDelete({ kind: "family", family })}
                onDeleteParent={(family, parent) => setPendingDelete({ kind: "parent", family, parent })}
              />
            </div>
          </>
        )}

        {tab === "usage" && (
          <>
            <header className="wizard-head">
              <div>
                <h1>AI usage</h1>
                <p>What Gemini costs: tokens in and out, time and money, per day, per family and parent, per model and per message.</p>
              </div>
            </header>
            <div className="wizard-body">
              <UsagePanel onAuthError={onAuthError} />
            </div>
          </>
        )}

        {tab === "team" && me.role === "super_admin" && (
          <div className="wizard-body">
            <TeamPanel me={me} onAuthError={onAuthError} />
          </div>
        )}

        {tab === "account" && (
          <div className="wizard-body">
            <ChangePassword onAuthError={onAuthError} />
          </div>
        )}
      </section>

      {pendingDelete && (
        <div className="modal-backdrop" role="presentation" onClick={() => !deleting && setPendingDelete(null)}>
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="del-title" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon"><AlertTriangle size={22} /></div>
            <h2 id="del-title">
              {pendingDelete.kind === "family"
                ? `Delete ${pendingDelete.family.child_name}'s family?`
                : `Delete ${pendingDelete.parent.call_name} (${pendingDelete.parent.name})?`}
            </h2>
            <p>
              {pendingDelete.kind === "family" ? (
                <>
                  All details will be deleted for good: <strong>{pendingDelete.family.parents.length} parent(s)</strong>, their medicines,
                  check-ins, alerts and messages, the emergency contacts, and {pendingDelete.family.child_name}&apos;s login.
                </>
              ) : (
                <>
                  All of {pendingDelete.parent.call_name}&apos;s details will be deleted for good: medicines, check-ins, alerts and messages.
                  {" "}{pendingDelete.family.child_name}&apos;s family and the other parents stay.
                </>
              )}
            </p>
            <p className="modal-warn">This can&apos;t be undone. Nobody is messaged about it.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setPendingDelete(null)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
                {deleting ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />} Yes, delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

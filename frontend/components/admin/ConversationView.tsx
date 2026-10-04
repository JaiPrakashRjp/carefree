"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Mic } from "lucide-react";
import type { MessageOut } from "@/lib/adminApi";
import { dayLabel, localDay } from "@/lib/days";

const PARTY_LABEL = { parent: "Parent", child: "Child", contact: "Emergency contact" } as const;

const time = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const dayKey = (iso: string) => localDay(iso);

function label(m: MessageOut): string {
  if (m.direction === "outbound") return `Alongside → ${PARTY_LABEL[m.party]}`;
  return `${PARTY_LABEL[m.party]}${m.phone ? ` · ${m.phone}` : ""}`;
}

/** Chat timeline, newest first: what people sent on the left, what Alongside sent on the right. */
export function ConversationView({ messages: oldestFirst }: { messages: MessageOut[] }) {
  const messages = [...oldestFirst].reverse();
  if (messages.length === 0) {
    return <p className="empty">No messages yet. They will appear here as soon as WhatsApp messages are sent or received.</p>;
  }

  return (
    <div className="timeline">
      <AnimatePresence initial={false}>
        {messages.map((m, i) => {
          const newDay = i === 0 || dayKey(messages[i - 1].created_at) !== dayKey(m.created_at);
          const isAlert = m.content?.includes("ALERT") || m.content?.startsWith("[urgent_alert]");
          return (
            <motion.div key={m.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
              {newDay && (
                <div className="day-sep">
                  <span>{dayLabel(localDay(m.created_at))}</span>
                </div>
              )}
              <div className={`msg ${m.direction} party-${m.party} ${isAlert ? "is-alert" : ""} ${m.status === "failed" ? "is-failed" : ""}`}>
                <div className="msg-meta">
                  <span>{label(m)}</span>
                  <span>{time(m.created_at)}</span>
                </div>
                <div className="msg-body">
                  {m.kind === "voice" && (
                    <span className="msg-tag">
                      <Mic size={12} /> voice
                    </span>
                  )}
                  {m.kind === "template" && <span className="msg-tag">template</span>}
                  {m.kind === "button" && m.direction === "inbound" && <span className="msg-tag">tapped</span>}
                  {m.content && <p>{m.content}</p>}
                  {m.transcript && (
                    <p className="transcript">
                      <strong>Said:</strong> “{m.transcript}”
                    </p>
                  )}
                  {!m.content && !m.transcript && <p className="muted">(no text)</p>}
                </div>
                {m.status === "failed" && (
                  <div className="msg-failed">
                    <AlertTriangle size={12} /> Not delivered
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

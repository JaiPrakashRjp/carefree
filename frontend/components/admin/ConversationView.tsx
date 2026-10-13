"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Bot, Mic } from "lucide-react";
import type { AICall, MessageOut } from "@/lib/adminApi";
import { dayLabel, localDay } from "@/lib/days";
import { inr, PURPOSE_LABEL, secs, tokens, usd } from "@/lib/money";

const PARTY_LABEL = { parent: "Parent", child: "Child", contact: "Emergency contact" } as const;

const time = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const dayKey = (iso: string) => localDay(iso);

function label(m: MessageOut): string {
  if (m.direction === "outbound") return `ParentVox → ${PARTY_LABEL[m.party]}`;
  return `${PARTY_LABEL[m.party]}${m.phone ? ` · ${m.phone}` : ""}`;
}

/** Under an AI-made message: each Gemini call (model, input / output tokens, time, cost) and the total. */
function AICost({ calls }: { calls: AICall[] }) {
  const sum = (f: (c: AICall) => number) => calls.reduce((s, c) => s + f(c), 0);
  return (
    <div className="ai-cost">
      {calls.map((c, i) => (
        <div key={i} className="ai-row">
          <span className="ai-what">
            <Bot size={12} /> {PURPOSE_LABEL[c.purpose] ?? c.purpose} · <code>{c.model}</code>
          </span>
          <span>
            In {tokens(c.text_in_tokens + c.audio_in_tokens)}
            {c.audio_in_tokens > 0 && <small> ({tokens(c.audio_in_tokens)} voice)</small>}
          </span>
          <span>
            Out {tokens(c.out_tokens)}
            {c.thinking_tokens > 0 && <small> ({tokens(c.thinking_tokens)} thinking)</small>}
          </span>
          <span>{secs(c.duration_ms)}</span>
          <span className="ai-money">{usd(c.cost_usd)} · {inr(c.cost_inr)}</span>
        </div>
      ))}
      {calls.length > 1 && (
        <div className="ai-row ai-total">
          <span className="ai-what">Total · {calls.length} AI calls</span>
          <span>In {tokens(sum((c) => c.text_in_tokens + c.audio_in_tokens))}</span>
          <span>Out {tokens(sum((c) => c.out_tokens))}</span>
          <span>{secs(sum((c) => c.duration_ms))}</span>
          <span className="ai-money">{usd(sum((c) => c.cost_usd))} · {inr(sum((c) => c.cost_inr))}</span>
        </div>
      )}
    </div>
  );
}

/** Chat timeline, newest first: what people sent on the left, what ParentVox sent on the right. */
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
                {m.ai_calls && m.ai_calls.length > 0 && <AICost calls={m.ai_calls} />}
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

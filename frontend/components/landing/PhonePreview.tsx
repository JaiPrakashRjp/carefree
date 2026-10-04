"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Play } from "lucide-react";
import { useEffect, useState } from "react";

type Msg =
  | { id: string; side: "in" | "out"; kind: "voice"; length: string }
  | { id: string; side: "in" | "out"; kind: "text"; text: string; alert?: boolean }
  | { id: string; side: "in"; kind: "buttons"; buttons: string[] };

const SCRIPT: Msg[] = [
  { id: "1", side: "in", kind: "voice", length: "0:12" },
  { id: "2", side: "in", kind: "text", text: "💊 Did you take your morning BP tablet?" },
  { id: "3", side: "in", kind: "buttons", buttons: ["✅ Taken", "❌ Not yet", "🆘 I need help"] },
  { id: "4", side: "out", kind: "text", text: "✅ Taken" },
  { id: "5", side: "out", kind: "voice", length: "0:08" },
  { id: "6", side: "in", kind: "voice", length: "0:06" },
];

const WAVE = [6, 12, 18, 10, 20, 14, 8, 16, 22, 12, 9, 17, 11, 19, 7, 13, 21, 10, 15, 8];

function Bubble({ m }: { m: Msg }) {
  if (m.kind === "buttons") {
    return (
      <div className="btn-row">
        {m.buttons.map((b) => (
          <span className="wa-btn" key={b}>
            {b}
          </span>
        ))}
      </div>
    );
  }
  return (
    <div className={`bubble ${m.side} ${m.kind === "text" && m.alert ? "alert" : ""}`}>
      {m.kind === "voice" ? (
        <div className="voice">
          <span className="voice-play">
            <Play size={13} fill="currentColor" />
          </span>
          <div className="wave">
            {WAVE.map((h, i) => (
              <span key={i} style={{ height: h }} />
            ))}
          </div>
          <small style={{ color: "#667" }}>{m.length}</small>
        </div>
      ) : (
        m.text
      )}
    </div>
  );
}

/** Animated WhatsApp conversation that loops: AI greeting → buttons → parent replies. */
export function PhonePreview() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const delay = count >= SCRIPT.length ? 3200 : 1100;
    const t = setTimeout(() => setCount((c) => (c >= SCRIPT.length ? 0 : c + 1)), delay);
    return () => clearTimeout(t);
  }, [count]);

  return (
    <div className="phone" aria-label="Example WhatsApp check-in">
      <div className="phone-screen">
        <div className="phone-head">
          <span className="phone-avatar">A</span>
          <div>
            <div style={{ fontWeight: 600 }}>Alongside</div>
            <div style={{ fontSize: 11, opacity: 0.7 }}>Amma ji&apos;s daily check-in</div>
          </div>
        </div>
        <div className="phone-body">
          <AnimatePresence initial={false}>
            {SCRIPT.slice(0, count).map((m) => (
              <motion.div
                key={m.id}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 26 }}
                style={{ display: "flex", flexDirection: "column" }}
              >
                <Bubble m={m} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

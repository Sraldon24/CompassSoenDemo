"use client";

import { Button } from "@/components/ui/button";
import { DEMO_AI_COUNTER_KEY, DEMO_AI_MESSAGE_CAP } from "@/lib/demo/sample-plan";
import { type Schedule, initialSchedule } from "@/lib/demo/scenarios";
import { useEffect, useState } from "react";
import { ScenarioBoard } from "./scenario-board";

export function DemoBoard(): React.ReactElement {
  const [schedule, setSchedule] = useState<Schedule>(initialSchedule);
  return (
    <div className="space-y-6">
      <ScenarioBoard schedule={schedule} setSchedule={setSchedule} />
      <DemoChat schedule={schedule} />
    </div>
  );
}

function countUsed(): number {
  try {
    return Math.max(
      0,
      Number.parseInt(sessionStorage.getItem(DEMO_AI_COUNTER_KEY) ?? "0", 10) || 0,
    );
  } catch {
    return 0;
  }
}

function DemoChat({ schedule }: { schedule: Schedule }): React.ReactElement {
  const [messages, setMessages] = useState<
    Array<{ role: "user" | "assistant"; text: string; plan?: string }>
  >([
    {
      role: "assistant",
      text: "Ask about your sample plan. For example, when can I take COMP 472?",
    },
  ]);
  const [input, setInput] = useState("");
  const [used, setUsed] = useState(0);
  const [pending, setPending] = useState(false);

  const planKey = schedule.join("|");
  useEffect(() => setUsed(countUsed()), []);
  const remaining = Math.max(0, DEMO_AI_MESSAGE_CAP - used);

  const send = async () => {
    const q = input.trim();
    if (!q || q.length > 500 || remaining <= 0 || pending) return;

    // Persist a per-session counter so a refresh doesn't reset the cap.
    const prior = Math.max(used, countUsed());
    if (prior >= DEMO_AI_MESSAGE_CAP) {
      setUsed(DEMO_AI_MESSAGE_CAP);
      return;
    }

    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setPending(true);
    let next = prior + 1;

    try {
      const res = await fetch("/api/demo/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q, schedule }),
      });
      const data: { payload?: { reply?: string } | null; error?: string | null } = await res
        .json()
        .catch(() => ({}));
      if (data.error === "demo_limit") next = DEMO_AI_MESSAGE_CAP;
      const reply = res.ok
        ? (data.payload?.reply ?? "Sorry, I couldn't answer that.")
        : data.error === "demo_limit"
          ? "You've used all your demo questions. You can still change your plan above."
          : "Compass is unavailable right now. You can still test the planner above.";
      setMessages((m) => [...m, { role: "assistant", text: reply, plan: planKey }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: "Network error — please try again." }]);
    } finally {
      try {
        sessionStorage.setItem(DEMO_AI_COUNTER_KEY, String(next));
      } catch {
        // Storage may be disabled. The server limit still applies.
      }
      setUsed(next);
      setPending(false);
    }
  };

  return (
    <div
      className="rounded-xl ring-hairline shadow-[var(--shadow-sm)] overflow-hidden"
      style={{ background: "var(--color-surface)" }}
    >
      <div
        className="px-4 py-2 border-b text-sm font-medium"
        style={{ borderColor: "var(--color-border)", background: "var(--color-surface-2)" }}
      >
        Ask Compass {remaining > 0 ? `(${remaining} left)` : "(limit reached)"}
      </div>
      <div
        aria-live="polite"
        className="scroll-slim max-h-72 overflow-y-auto p-4 space-y-3 break-words"
      >
        {messages.map((m, i) => (
          <div
            key={`${m.role}-${i}`}
            className="text-sm"
            style={{ color: m.role === "user" ? "var(--color-text)" : "var(--color-text-muted)" }}
          >
            {m.plan && m.plan !== planKey && (
              <small className="block">Answer for a previous schedule</small>
            )}
            <span className="font-medium">{m.role === "user" ? "You" : "Compass"}:</span> {m.text}
          </div>
        ))}
      </div>
      <div className="flex gap-2 p-3 border-t" style={{ borderColor: "var(--color-border)" }}>
        <input
          aria-label="Ask Compass about this plan"
          maxLength={500}
          className="min-w-0 flex-1 rounded-lg ring-hairline px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
          style={{ background: "var(--color-surface-2)" }}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder={remaining > 0 ? "Ask about this plan…" : "Demo limit reached"}
          disabled={remaining <= 0 || pending}
        />
        <Button
          size="sm"
          className="pressable"
          onClick={send}
          disabled={remaining <= 0 || pending || !input.trim()}
        >
          {pending ? "…" : "Send"}
        </Button>
      </div>
    </div>
  );
}

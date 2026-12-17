/**
 * POST /api/demo/chat — no-auth AI taste-test for /demo.
 *
 * The client enforces a 5-message session cap; this route enforces a per-IP
 * daily cap as the real backstop (sessionStorage is trivially bypassed).
 * Answers are constrained to the validated sample plan so we don't leak general
 * Groq capacity to anonymous traffic.
 */

import { generateResponse } from "@/lib/ai/provider";
import { apiError, apiOk } from "@/lib/api/response";
import { DEMO_AI_MESSAGE_CAP, DEMO_CATALOG } from "@/lib/demo/sample-plan";
import { type Schedule, analyze, initialSchedule, scheduleSchema } from "@/lib/demo/scenarios";
import { rateLimitByIp } from "@/lib/ip-rate-limit";
import type { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  message: z.string().trim().min(1).max(500),
  schedule: scheduleSchema.optional(),
});

function demoSystem(schedule: Schedule): string {
  const { courses, conflicts } = analyze(schedule);
  return `You are Compass, a friendly AI advisor for Concordia BEng Software Engineering students, answering in a public DEMO.

The user is viewing this SAMPLE plan (you may reference it):
${courses.map((p) => `- ${p.courseCode} (${p.term}, ${p.status})`).join("\n")}

Prerequisites in this sample only:
${DEMO_CATALOG.filter((c) => c.prereqs?.all?.length)
  .map((c) => `- ${c.code} requires ${c.prereqs?.all?.join(" and ")}`)
  .join("\n")}
Current conflicts in this scenario:
${conflicts.map((i) => i.message).join("\n") || "None"}

Rules:
- Keep answers under 100 words.
- Be concrete and helpful about course sequencing / prerequisites.
- If asked something requiring their real transcript, explain that this demo uses only sample courses.
- Never invent Concordia policies you're unsure about.`;
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return (fwd.split(",")[0] ?? fwd).trim();
  return req.headers.get("x-real-ip") ?? "demo-anon";
}

export async function POST(req: Request): Promise<NextResponse> {
  let parsed: z.infer<typeof bodySchema>;
  try {
    parsed = bodySchema.parse(await req.json());
  } catch {
    return apiError("invalid_body", 400);
  }

  // Per-IP daily backstop — generous enough for a genuine try, tight enough
  // that anon traffic can't drain the Groq budget.
  const limit = rateLimitByIp(
    clientIp(req),
    "demoChat",
    DEMO_AI_MESSAGE_CAP * 4,
    24 * 60 * 60 * 1000,
  );
  if (!limit.allowed) {
    return apiError("demo_limit", 429);
  }

  try {
    const { text } = await generateResponse({
      task: "chat-simple",
      system: demoSystem(parsed.schedule ?? initialSchedule),
      messages: [{ role: "user", content: parsed.message }],
      temperature: 0.3,
      maxTokens: 200,
    });
    return apiOk({ reply: text });
  } catch (err) {
    console.error("[demo-chat] failed:", err);
    return apiError("ai_unavailable", 503);
  }
}

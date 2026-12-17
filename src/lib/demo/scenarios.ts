import { calculateTermWorkload } from "@/lib/domain/workload";
import { buildPlan, groupByTerm, validatePlan } from "@/lib/validation/plan";
import { z } from "zod";
import { DEMO_CATALOG, DEMO_PLAN } from "./sample-plan";

export const completed = DEMO_PLAN.filter((p) => p.status === "completed");
export const upcoming = DEMO_PLAN.filter((p) => p.status === "planned");
export const terms = ["Fall 2026", "Winter 2027", "Fall 2027"] as const;

// A client can only choose a term for each of the four planned courses.
// Course names, dates for completed courses and catalog rules stay on the server.
export const scheduleSchema = z.array(z.enum(terms)).length(upcoming.length);
export type Schedule = z.infer<typeof scheduleSchema>;
export const initialSchedule = scheduleSchema.parse(upcoming.map((c) => c.term));

export function analyze(schedule: Schedule) {
  const courses = [
    ...completed,
    ...upcoming.map((course, i) => ({ ...course, term: schedule[i] ?? course.term })),
  ];
  const plan = buildPlan(courses, DEMO_CATALOG);
  const issues = validatePlan(plan);
  const grouped = groupByTerm(courses);
  const columns = terms.map((term) => {
    const items = grouped.get(term) ?? [];
    return {
      term,
      items,
      notes: issues.filter((i) => i.term === term && i.severity !== "error"),
      ...calculateTermWorkload(items, plan.catalog),
    };
  });
  return {
    courses,
    columns,
    conflicts: issues.filter((issue) => issue.severity === "error"),
    peak: Math.max(...columns.map((c) => c.hoursPerWeek)),
  };
}

export function changes(before: Schedule, after: Schedule): string[] {
  return upcoming.flatMap((c, i) =>
    before[i] === after[i] ? [] : [`${c.courseCode} to ${after[i]}`],
  );
}

// The public sample has only 3^4 = 81 assignments. Check each with the same
// validator as the full planner. Never use exhaustive search on a real degree.
export function suggest(schedule: Schedule, goal: "repair" | "balance") {
  let best: { schedule: Schedule; score: number[]; peak: number } | undefined;
  const budget = terms.length ** upcoming.length;
  if (budget > 1000) return undefined;
  for (let id = 0; id < budget; id++) {
    const candidate = upcoming.map((_, index) => {
      const term = Math.floor(id / terms.length ** index) % terms.length;
      return terms[term] ?? terms[0];
    });
    const view = analyze(candidate);
    if (
      view.conflicts.length ||
      view.columns.some((c) => c.notes.some((n) => n.severity === "warning"))
    )
      continue;
    const offsets = candidate.map(
      (term, i) => terms.indexOf(term) - terms.indexOf(schedule[i] ?? term),
    );
    const edits = offsets.filter((n) => n !== 0).length;
    const distance = offsets.reduce((total, n) => total + Math.abs(n), 0);
    // For equally small repairs, postpone a dependent course before pulling
    // its prerequisite earlier. For balancing, minimize the busiest term first.
    const score = [
      ...(goal === "balance" ? [view.peak] : []),
      edits,
      distance,
      offsets.filter((n) => n < 0).length,
      view.peak,
    ];
    if (!best) {
      best = { schedule: candidate, score, peak: view.peak };
      continue;
    }
    const prior = best.score;
    const firstDiff = score.findIndex((value, i) => value !== prior[i]);
    if (firstDiff >= 0 && (score[firstDiff] ?? 0) < (prior[firstDiff] ?? 0)) {
      best = { schedule: candidate, score, peak: view.peak };
    }
  }
  return best;
}

import { DEMO_PLAN } from "@/lib/demo/sample-plan";
import {
  type Schedule,
  analyze,
  changes,
  completed,
  initialSchedule,
  scheduleSchema,
  suggest,
  terms,
  upcoming,
} from "@/lib/demo/scenarios";
import { describe, expect, it } from "vitest";

describe("public what-if planner", () => {
  it("keeps the original sample intact when a prerequisite moves", () => {
    expect(analyze(initialSchedule).courses).toEqual(DEMO_PLAN);
    const delayed: Schedule = ["Winter 2027", "Fall 2026", "Winter 2027", "Winter 2027"];
    const plan = analyze(delayed);
    expect(plan.conflicts.map((c) => c.courseCode)).toEqual(["COMP 472"]);
    expect(plan.columns.map((c) => c.credits)).toEqual([3.5, 10, 0]);
    const repair = suggest(delayed, "repair");
    expect(repair && changes(delayed, repair.schedule)).toEqual(["COMP 472 to Fall 2027"]);
    expect(analyze(initialSchedule).conflicts).toEqual([]);
    expect(DEMO_PLAN.find((p) => p.courseCode === "COMP 352")?.term).toBe("Fall 2026");
  });

  it("reports estimated peak hours before and after balancing", () => {
    expect(analyze(initialSchedule).peak).toBe(18);
    const balanced = suggest(initialSchedule, "balance");
    expect(balanced?.peak).toBe(16);
    expect(balanced && changes(initialSchedule, balanced.schedule)).toHaveLength(1);
  });

  it("checks all 81 starting positions against the minimum-edit and lowest-peak solutions", () => {
    const schedules: Schedule[] = [];
    for (const a of terms)
      for (const b of terms)
        for (const c of terms)
          for (const d of terms) {
            schedules.push([a, b, c, d]);
          }
    expect(upcoming).toHaveLength(4);
    expect(schedules).toHaveLength(81);
    const valid = schedules.filter((s) => analyze(s).conflicts.length === 0);
    const peak = Math.min(...valid.map((s) => analyze(s).peak));
    for (const s of schedules) {
      const repair = suggest(s, "repair")?.schedule;
      const balance = suggest(s, "balance")?.schedule;
      if (!repair || !balance) throw new Error("Missing feasible plan");
      const best = Math.min(...valid.map((v) => changes(s, v).length));
      expect(changes(s, repair)).toHaveLength(best);
      expect(analyze(balance).peak).toBe(peak);
      for (const candidate of [repair, balance]) {
        const plan = analyze(candidate);
        expect(plan.conflicts).toEqual([]);
        expect(plan.courses.filter((c) => c.status === "completed")).toEqual(completed);
        expect(plan.columns.reduce((n, t) => n + t.credits, 0)).toBe(13.5);
      }
    }
  });

  it("rejects invalid terms, additional courses and incomplete assignments", () => {
    expect(scheduleSchema.safeParse(initialSchedule).success).toBe(true);
    expect(scheduleSchema.safeParse(initialSchedule.slice(1)).success).toBe(false);
    expect(scheduleSchema.safeParse([...initialSchedule, "Fall 2026"]).success).toBe(false);
    expect(scheduleSchema.safeParse(["Fall 2039", ...initialSchedule.slice(1)]).success).toBe(
      false,
    );
  });
});

"use client";

import { Button } from "@/components/ui/button";
import { DEMO_CATALOG } from "@/lib/demo/sample-plan";
import {
  type Schedule,
  analyze,
  changes,
  completed,
  initialSchedule,
  suggest,
  terms,
  upcoming,
} from "@/lib/demo/scenarios";
import { AlertTriangle, CheckCircle2, Clock3, RotateCcw, Undo2 } from "lucide-react";
import { useMemo, useState } from "react";

const catalog = new Map(DEMO_CATALOG.map((c) => [c.code, c]));
const conflictExample = initialSchedule.map((term, i) =>
  upcoming[i]?.courseCode === "COMP 352" ? ("Winter 2027" as const) : term,
);

export function ScenarioBoard({
  schedule,
  setSchedule,
}: {
  schedule: Schedule;
  setSchedule: (value: Schedule) => void;
}) {
  const [history, setHistory] = useState<Schedule[]>([]);
  const view = useMemo(() => analyze(schedule), [schedule]);
  const problem = view.conflicts[0];
  const suggestion = useMemo(
    () => suggest(schedule, problem ? "repair" : "balance"),
    [schedule, problem],
  );
  const edits = suggestion ? changes(schedule, suggestion.schedule) : [];
  const improve = suggestion && edits.length > 0 && (problem || suggestion.peak < view.peak);
  const changed = changes(initialSchedule, schedule).length > 0;

  function apply(next: Schedule) {
    if (changes(schedule, next).length === 0) return;
    setHistory((past) => [...past.slice(-19), schedule]);
    setSchedule(next);
  }

  function undo() {
    const last = history.at(-1);
    if (last) {
      setSchedule(last);
      setHistory((past) => past.slice(0, -1));
    }
  }

  function move(code: string, term: string) {
    const target = terms.find((item) => item === term);
    if (!target) return;
    apply(schedule.map((current, i) => (upcoming[i]?.courseCode === code ? target : current)));
    // Keep keyboard focus on the course after it moves to another column.
    requestAnimationFrame(() =>
      document.getElementById(code.replace(" ", "-"))?.focus({ preventScroll: true }),
    );
  }

  return (
    <section aria-label="Sample course planner" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <details className="min-w-0 text-sm text-[var(--ink-2)]">
          <summary className="cursor-pointer font-medium">
            {completed.length} completed courses
          </summary>
          <ul className="mt-2 space-y-1">
            {completed.map((item) => (
              <li key={item.courseCode}>
                <strong>{item.courseCode}</strong> · {item.term} ·{" "}
                {catalog.get(item.courseCode)?.title}
              </li>
            ))}
          </ul>
        </details>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={changes(schedule, conflictExample).length === 0}
            onClick={() => apply(conflictExample)}
          >
            Try a conflict
          </Button>
          <Button size="sm" variant="ghost" disabled={!history.length} onClick={undo}>
            <Undo2 /> Undo
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!changed}
            onClick={() => apply(initialSchedule)}
          >
            <RotateCcw /> Reset
          </Button>
        </div>
      </div>

      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--ink)] p-4 shadow-[var(--hard-shadow)]"
        style={{ background: problem ? "var(--bad-soft)" : "var(--accent-soft)" }}
      >
        <div
          className="flex min-w-0 flex-1 basis-64 items-start gap-3"
          role="status"
          aria-live="polite"
        >
          {problem ? (
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
          )}
          <div>
            <h2 className="text-base font-bold">
              {problem ? "Prerequisite conflict" : "Prerequisites met"}
            </h2>
            <p className="mt-0.5 text-sm">
              {problem ? problem.message : `Busiest term ≈ ${view.peak} hours/week.`}
              {improve && suggestion && !problem
                ? ` Spread the courses across three terms to bring it down to ${suggestion.peak}.`
                : ""}
            </p>
            {improve && <p className="mt-1 text-xs font-medium">Move {edits.join(" and ")}.</p>}
          </div>
        </div>
        {improve && suggestion && (
          <Button onClick={() => apply(suggestion.schedule)}>
            {problem ? "Fix conflict" : "Balance workload"}
          </Button>
        )}
      </div>

      <div className="grid items-stretch gap-4 md:grid-cols-3">
        {view.columns.map((column) => (
          <section
            key={column.term}
            aria-label={column.term}
            className="min-w-0 space-y-3 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-3.5"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <h3 className="text-lg font-semibold tracking-tight">{column.term}</h3>
                <span className="font-mono text-xs">{column.credits} cr</span>
              </div>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ink-2)]">
                <Clock3 className="size-3.5" /> {column.hoursPerWeek} h/week
              </p>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--line)]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent)]"
                  style={{ width: `${(100 * column.hoursPerWeek) / Math.max(1, view.peak)}%` }}
                />
              </div>
            </div>
            {column.items.map(({ courseCode }) => {
              const course = catalog.get(courseCode);
              const invalid = view.conflicts.some((issue) => issue.courseCode === courseCode);
              return (
                <article
                  key={courseCode}
                  className="space-y-2 rounded-lg border p-3"
                  style={{
                    borderColor: invalid ? "var(--bad)" : "var(--line)",
                    background: invalid ? "var(--bad-soft)" : "var(--surface-2)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="rounded border border-[var(--line-strong)] bg-[var(--surface)] px-1.5 py-0.5 font-mono font-bold">
                      {courseCode}
                    </span>
                    <span>{course?.credits} cr</span>
                  </div>
                  <p className="text-sm font-medium leading-snug">{course?.title}</p>
                  {invalid && <p className="text-xs font-bold">Check prerequisite</p>}
                  <select
                    aria-label={`Term for ${courseCode}`}
                    id={courseCode.replace(" ", "-")}
                    value={column.term}
                    className="min-h-9 w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-2 text-sm focus-visible:outline-2"
                    onChange={(event) => move(courseCode, event.currentTarget.value)}
                  >
                    {terms.map((term) => (
                      <option key={term}>{term}</option>
                    ))}
                  </select>
                </article>
              );
            })}
            {!column.items.length && (
              <p className="rounded-lg border border-dashed border-[var(--line-strong)] p-4 text-sm text-[var(--ink-2)]">
                No courses yet. Choose {column.term} on a course to move it here.
              </p>
            )}
            {column.notes.map((note) => (
              <p key={note.rule} className="text-xs text-[var(--ink-2)]">
                {note.message}
              </p>
            ))}
          </section>
        ))}
      </div>
      <p className="text-xs text-[var(--ink-2)]">
        This is part of a sample degree. Hours are estimates based on 2.5 hours per credit each
        week. Bars compare terms against the busiest one.
      </p>
    </section>
  );
}

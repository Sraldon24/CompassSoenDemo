import type { Metadata } from "next";
import Link from "next/link";
import { DemoBoard } from "./demo-board";

export const metadata: Metadata = {
  title: "Try the demo — SOEN Compass",
  description:
    "Move courses, check prerequisites and balance a sample degree plan without signing in.",
};

export default function DemoPage(): React.ReactElement {
  return (
    <main className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <header className="border-b border-[var(--line-strong)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link href="/" className="font-bold tracking-tight">
            SOEN Compass
          </Link>
          <Link
            href="/signup"
            className="rounded-md border border-[var(--line-strong)] px-3 py-1.5 text-sm font-semibold hover:bg-[var(--accent-soft)]"
          >
            Request access
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8 md:py-9">
        <div className="space-y-2">
          <p className="eyebrow">Interactive demo · Software Engineering</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            What if I move a course?
          </h1>
          <p className="text-sm text-[var(--ink-2)] sm:text-base">
            Choose a new term on any course to see how the prerequisites and workload change. This
            sample resets when you refresh.
          </p>
        </div>
        <DemoBoard />
      </div>
    </main>
  );
}

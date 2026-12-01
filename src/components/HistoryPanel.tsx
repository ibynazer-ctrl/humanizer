"use client";

import { useTransition } from "react";
import { setSaveHistory } from "@/app/dashboard/actions";

export interface RewriteRow {
  id: string;
  status: "pending" | "succeeded" | "failed";
  input_word_count: number;
  output_word_count: number | null;
  credits_charged: number;
  tone: string;
  format: string;
  created_at: string;
  input_text: string | null;
  output_text: string | null;
}

const STATUS_LABEL = { pending: "In progress", succeeded: "Done", failed: "Failed · refunded" };

export function HistoryPanel({ rows, saveHistory }: { rows: RewriteRow[]; saveHistory: boolean }) {
  const [pending, startTransition] = useTransition();

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold">Recent rewrites</h2>
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input
            type="checkbox"
            checked={saveHistory}
            disabled={pending}
            onChange={(e) => startTransition(() => setSaveHistory(e.target.checked))}
            className="h-4 w-4 accent-stone-900"
          />
          Save the full text of future rewrites
        </label>
      </div>
      <p className="mt-1 text-sm text-stone-500">
        By default we keep only word counts and timestamps, not your text.
      </p>

      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-stone-500">No rewrites yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-stone-200 rounded-lg border border-stone-200 bg-white">
          {rows.map((r) => (
            <li key={r.id} className="px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-stone-500">{new Date(r.created_at).toLocaleString()}</span>
                <span className="tabular-nums">
                  {r.input_word_count.toLocaleString()} → {r.output_word_count?.toLocaleString() ?? "–"} words ·{" "}
                  {r.credits_charged} credit{r.credits_charged === 1 ? "" : "s"} · {r.tone} {r.format.toLowerCase()} ·{" "}
                  <span className={r.status === "failed" ? "text-red-700" : ""}>{STATUS_LABEL[r.status]}</span>
                </span>
              </div>
              {r.output_text && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-stone-600 hover:text-stone-900">Show text</summary>
                  <div className="mt-2 grid gap-3 lg:grid-cols-2">
                    <div className="whitespace-pre-wrap rounded bg-stone-50 p-3 text-stone-600">{r.input_text}</div>
                    <div className="whitespace-pre-wrap rounded bg-stone-50 p-3">{r.output_text}</div>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AUDIENCES,
  FORMATS,
  LENGTHS,
  MAX_INPUT_WORDS,
  TONES,
  WORDS_PER_CREDIT,
  countWords,
  creditsForWords,
  type Audience,
  type Format,
  type Length,
  type Tone,
} from "@/lib/config";

interface Result {
  original: string;
  rewritten: string;
}

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Rewriter({ initialBalance }: { initialBalance: number }) {
  const router = useRouter();
  const [balance, setBalance] = useState(initialBalance);
  const [draft, setDraft] = useState("");
  const [tone, setTone] = useState<Tone>("Professional");
  const [audience, setAudience] = useState<Audience>("General readers");
  const [format, setFormat] = useState<Format>("Email");
  const [length, setLength] = useState<Length>("Keep same");
  const [brandVoice, setBrandVoice] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsCredits, setNeedsCredits] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);

  const words = countWords(draft);
  const cost = creditsForWords(words);
  const tooLong = words > MAX_INPUT_WORDS;
  const canAfford = cost <= balance;

  async function onRewrite() {
    setLoading(true);
    setError(null);
    setNeedsCredits(false);
    setCopied(false);
    try {
      const res = await fetch("/api/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, tone, audience, format, length, brandVoice: brandVoice || undefined }),
      });
      const data = await res.json().catch(() => ({ error: "Unexpected server response." }));
      if (typeof data.balance === "number") setBalance(data.balance);
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setNeedsCredits(res.status === 402);
        return;
      }
      setResult({ original: draft, rewritten: data.text });
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setLoading(false);
      router.refresh(); // updates the balance in the header and the history list
    }
  }

  async function onCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result.rewritten);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight">Rewrite a draft</h1>
          <p className="mt-1 text-sm text-stone-600">
            1 credit per {WORDS_PER_CREDIT} words, rounded up. Up to {MAX_INPUT_WORDS.toLocaleString()} words per rewrite.
          </p>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white px-4 py-2 text-right">
          <div className="text-xs uppercase tracking-wide text-stone-500">Balance</div>
          <div className="text-xl font-semibold tabular-nums">
            {balance} <span className="text-sm font-normal text-stone-500">credits</span>
          </div>
          <Link href="/pricing" className="text-xs text-stone-600 underline hover:text-stone-900">
            Buy more
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Tone" value={tone} options={TONES} onChange={setTone} />
        <Select label="Audience" value={audience} options={AUDIENCES} onChange={setAudience} />
        <Select label="Format" value={format} options={FORMATS} onChange={setFormat} />
        <Select label="Length" value={length} options={LENGTHS} onChange={setLength} />
      </div>

      <label className="mt-4 block">
        <span className="text-xs font-medium uppercase tracking-wide text-stone-500">
          Brand voice notes <span className="normal-case text-stone-400">(optional)</span>
        </span>
        <input
          value={brandVoice}
          onChange={(e) => setBrandVoice(e.target.value)}
          maxLength={1000}
          placeholder='e.g. "Plain-spoken, a little dry. Never say synergy or leverage."'
          className="mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm focus:border-stone-900 focus:outline-none"
        />
      </label>

      <label className="mt-4 block">
        <span className="text-xs font-medium uppercase tracking-wide text-stone-500">Draft</span>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={12}
          placeholder="Paste the draft you want rewritten…"
          className="mt-1 w-full resize-y rounded-md border border-stone-300 bg-white px-3 py-2 text-sm leading-relaxed focus:border-stone-900 focus:outline-none"
        />
      </label>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className={`text-sm tabular-nums ${tooLong ? "text-red-700" : "text-stone-600"}`}>
          {words.toLocaleString()} / {MAX_INPUT_WORDS.toLocaleString()} words
          {words > 0 && !tooLong && (
            <>
              {" "}· costs {cost} credit{cost === 1 ? "" : "s"}
              {!canAfford && <span className="text-red-700"> (you have {balance})</span>}
            </>
          )}
        </p>
        <button
          onClick={onRewrite}
          disabled={loading || words === 0 || tooLong || !canAfford}
          className="rounded-md bg-stone-900 px-5 py-2 text-sm font-medium text-white hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "Rewriting…" : "Rewrite"}
        </button>
      </div>

      {loading && (
        <p className="mt-3 text-sm text-stone-500">
          Rewriting, then reviewing its own work. Long drafts can take a minute or two.
        </p>
      )}
      {error && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}{" "}
          {needsCredits && (
            <Link href="/pricing" className="font-medium underline">
              See credit packs
            </Link>
          )}
        </div>
      )}

      {result && (
        <div className="mt-8 grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-stone-200 bg-white">
            <div className="flex h-11 items-center border-b border-stone-200 px-4 text-sm font-medium text-stone-500">
              Original · {countWords(result.original).toLocaleString()} words
            </div>
            <div className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed text-stone-600">{result.original}</div>
          </div>
          <div className="rounded-lg border border-stone-900 bg-white">
            <div className="flex h-11 items-center justify-between border-b border-stone-200 px-4 text-sm font-medium">
              <span>Rewritten · {countWords(result.rewritten).toLocaleString()} words</span>
              <button
                onClick={onCopy}
                className="rounded border border-stone-300 px-2.5 py-1 text-xs font-medium hover:bg-stone-100"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="whitespace-pre-wrap px-4 py-3 text-sm leading-relaxed">{result.rewritten}</div>
          </div>
        </div>
      )}
    </section>
  );
}

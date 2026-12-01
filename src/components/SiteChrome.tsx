import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export async function SiteHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let balance: number | null = null;
  if (user) {
    const { data } = await supabase.from("credit_balances").select("balance").eq("user_id", user.id).maybeSingle();
    balance = data?.balance ?? 0;
  }

  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="font-serif text-lg font-semibold tracking-tight">
          Humanizer
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/pricing" className="text-stone-600 hover:text-stone-900">
            Pricing
          </Link>
          {user ? (
            <>
              <Link href="/dashboard" className="text-stone-600 hover:text-stone-900">
                Dashboard
              </Link>
              <span
                className="rounded-full bg-stone-100 px-3 py-1 font-medium tabular-nums"
                title="1 credit rewrites up to 500 words"
              >
                {balance} credit{balance === 1 ? "" : "s"}
              </span>
              <form action="/auth/signout" method="post">
                <button className="text-stone-600 hover:text-stone-900">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="text-stone-600 hover:text-stone-900">
                Log in
              </Link>
              <Link href="/signup" className="rounded-md bg-stone-900 px-3 py-1.5 font-medium text-white hover:bg-stone-700">
                Try it free
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-stone-500">
        <span>© {new Date().getFullYear()} Humanizer</span>
        <div className="flex gap-4">
          <Link href="/pricing" className="hover:text-stone-900">Pricing</Link>
          <Link href="/terms" className="hover:text-stone-900">Terms</Link>
          <Link href="/privacy" className="hover:text-stone-900">Privacy</Link>
        </div>
      </div>
    </footer>
  );
}

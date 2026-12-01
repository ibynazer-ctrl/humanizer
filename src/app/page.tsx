import Link from "next/link";

const BEFORE = `In today's fast-paced digital landscape, it's important to note that effective communication is more crucial than ever. Moreover, our innovative solution empowers teams to seamlessly navigate the complexities of collaboration, fostering synergy and driving results.`;

const AFTER = `Your team loses hours to messages nobody reads twice. We built a tool that cuts the back-and-forth, so decisions happen in one thread instead of five.`;

export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-4xl px-4 pb-16 pt-20 text-center">
        <h1 className="font-serif text-4xl font-semibold tracking-tight sm:text-6xl">
          Your draft, minus the robot.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-stone-600">
          Paste an AI-drafted email, post or page. Humanizer rewrites it the way a sharp professional editor would:
          varied rhythm, no stock phrases, your tone and your brand voice. Every fact stays put.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/signup" className="rounded-md bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700">
            Start with 5 free credits
          </Link>
          <Link href="/pricing" className="rounded-md border border-stone-300 bg-white px-5 py-2.5 font-medium hover:bg-stone-100">
            See pricing
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-20 md:grid-cols-2">
        <div className="rounded-lg border border-stone-200 bg-white p-6">
          <div className="text-xs font-medium uppercase tracking-wide text-stone-400">Before</div>
          <p className="mt-3 leading-relaxed text-stone-500">{BEFORE}</p>
        </div>
        <div className="rounded-lg border border-stone-900 bg-white p-6">
          <div className="text-xs font-medium uppercase tracking-wide text-stone-500">After</div>
          <p className="mt-3 leading-relaxed">{AFTER}</p>
        </div>
      </section>

      <section className="border-y border-stone-200 bg-white">
        <div className="mx-auto grid max-w-5xl gap-10 px-4 py-16 md:grid-cols-3">
          <div>
            <h2 className="font-semibold">Written for your reader</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Pick the tone, audience and format. A cold sales email and an investor update shouldn&apos;t sound the same.
            </p>
          </div>
          <div>
            <h2 className="font-semibold">Your brand voice, kept</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Add notes on how you write and the words you never use. Humanizer follows them on every rewrite.
            </p>
          </div>
          <div>
            <h2 className="font-semibold">Edited twice</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              After the rewrite, a second editing pass hunts down any sentence that still sounds generic and fixes just those.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="font-serif text-2xl font-semibold">Honest about what it does</h2>
        <p className="mt-4 leading-relaxed text-stone-600">
          Humanizer makes your writing better. It doesn&apos;t promise to beat AI detectors, because no tool honestly can:
          detectors change constantly and often flag human writing too. What you get is clearer prose that sounds
          like a person who knows what they&apos;re talking about.
        </p>
      </section>
    </>
  );
}

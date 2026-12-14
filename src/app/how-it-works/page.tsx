import type { Metadata } from "next";
import Link from "next/link";
import TrackedLink from "@/components/analytics/TrackedLink";
import CookieSettingsLink from "@/components/analytics/CookieSettingsLink";

const TITLE = "How DGG NexusHub Works | Verified Tech Talent in Nigeria";
const DESCRIPTION =
  "How talent is trained, assessed and admitted to DGG NexusHub, and how startups and business owners apply, consult and hire verified tech talent in Nigeria.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/how-it-works" },
  // Page-level openGraph/twitter replace the layout's, so repeat the shared fields.
  openGraph: {
    type: "website",
    siteName: "DGG NexusHub",
    locale: "en_NG",
    title: TITLE,
    description: DESCRIPTION,
    url: "/how-it-works",
    images: [{ url: "/dgg-logo.png", width: 132, height: 132, alt: "DGG NexusHub logo" }],
  },
  twitter: { card: "summary", title: TITLE, description: DESCRIPTION, images: ["/dgg-logo.png"] },
};

const TALENT_STEPS = [
  { title: "Train at DGG Academy", body: "Complete your DGG Academy training track." },
  {
    title: "Gain real experience",
    body: "Finish either a 2-month internship or a 4-month volunteer programme.",
  },
  {
    title: "Score 80% or above",
    body: "Your training and programme performance is assessed. You need 80% or above to qualify.",
  },
  {
    title: "Get admitted",
    body: "Qualified talent is admitted to NexusHub and becomes visible to verified employers.",
  },
];

const EMPLOYER_STEPS = [
  { title: "Apply", body: "Startups and business owners apply to join NexusHub." },
  {
    title: "Have a short consultation",
    body: "We meet with you briefly to understand your business and the roles you need.",
  },
  {
    title: "Hire verified talent",
    body: "Choose from professionals who have already been trained, assessed and admitted.",
  },
];

function Steps({ steps }: { steps: { title: string; body: string }[] }) {
  return (
    <ol className="space-y-4">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-4">
          <span className="shrink-0 w-8 h-8 rounded-full bg-[#f2b42c] text-[#512d7c] font-black text-sm flex items-center justify-center">
            {i + 1}
          </span>
          <div>
            <h3 className="font-bold text-white">{step.title}</h3>
            <p className="text-white/70 text-sm leading-relaxed">{step.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-[#07020d] text-white flex flex-col">
      <header className="w-full max-w-4xl mx-auto px-5 py-5 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-extrabold tracking-tight">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/dgg-logo.png" alt="" width={32} height={32} className="rounded-lg bg-white p-0.5" />
          <span>DGG NexusHub</span>
        </Link>
        <Link href="/" className="text-sm font-bold text-[#f2b42c] hover:underline">
          Sign in →
        </Link>
      </header>

      <main className="w-full max-w-4xl mx-auto px-5 pb-16 flex-1">
        <section className="py-10">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">How DGG NexusHub works</h1>
          <p className="mt-4 text-white/75 leading-relaxed max-w-2xl">
            DGG NexusHub is the talent marketplace of D-Global Growthfield Limited. Every professional on the
            platform has been trained, assessed and admitted. Every employer has been consulted before hiring.
          </p>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-xl font-extrabold mb-5">For talent</h2>
            <Steps steps={TALENT_STEPS} />
            <a
              href="https://learning.dglobalgrowthfield.com/"
              className="mt-6 inline-block w-full text-center py-3 rounded-xl bg-[#512d7c] hover:bg-[#3e215f] font-bold text-sm"
            >
              Start learning at DGG Academy →
            </a>
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <h2 className="text-xl font-extrabold mb-5">For employers</h2>
            <Steps steps={EMPLOYER_STEPS} />
            <TrackedLink
              href="/"
              event="employer_signup_start"
              className="mt-6 inline-block w-full text-center py-3 rounded-xl bg-[#ff7a00] hover:opacity-95 font-bold text-sm"
            >
              Apply as an employer →
            </TrackedLink>
          </section>
        </div>
      </main>

      <footer className="border-t border-white/10">
        <div className="w-full max-w-4xl mx-auto px-5 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="text-white/50">&copy; 2026 D-Global Growthfield Limited. All rights reserved.</span>
          <nav className="flex gap-5 font-bold">
            <a href="https://dglobalgrowthfield.com/" className="text-[#f2b42c] hover:underline">
              D-Global Growthfield
            </a>
            <a href="https://learning.dglobalgrowthfield.com/" className="text-purple-300 hover:underline">
              DGG Academy (LMS)
            </a>
            <CookieSettingsLink className="text-white/60 hover:text-white" />
          </nav>
        </div>
      </footer>
    </div>
  );
}

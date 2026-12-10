import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Terms of Service — Monid Claw',
  description: 'Terms of Service for Monid Claw autonomous research and creator outreach workspace.',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#09090B] text-zinc-100 px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-8">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-amber-400 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Monid Claw</span>
          </Link>
          <Link
            href="/privacy"
            className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            Privacy Policy
          </Link>
        </div>

        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-zinc-50">
            Terms of Service
          </h1>
          <p className="font-[family-name:var(--font-mono)] text-xs text-zinc-500">
            Effective December 2026 · Monid Claw
          </p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-zinc-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">1. Acceptance of Terms</h2>
            <p>
              By accessing or using Monid Claw, you agree to be bound by these Terms of Service and
              all applicable laws and platform policies governing connected third-party services.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">2. Service Description</h2>
            <p>
              Monid Claw provides AI-assisted discovery, public social data inspection, and
              personalized creator outreach drafting via Monid endpoints and connected social OAuth
              integrations (including TikTok Login Kit and Instagram Messaging).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              3. Acceptable Use &amp; Platform Compliance
            </h2>
            <p>
              You are responsible for all queries executed and messages sent using your connected
              accounts. You agree not to send unsolicited spam, violate rate limits, bypass access
              controls, or breach TikTok Developer Terms or Meta Platform Terms.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">4. Third-Party Services</h2>
            <p>
              Data retrieval and messaging rely on third-party APIs whose availability, pricing,
              and schema limits are governed by their respective providers. We do not guarantee
              uninterrupted third-party availability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">5. Limitation of Liability</h2>
            <p>
              Monid Claw is provided on an &ldquo;as is&rdquo; basis without warranties of any
              kind. To the fullest extent permitted by law, we are not liable for indirect,
              incidental, or consequential damages arising from your use of the application.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

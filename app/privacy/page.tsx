import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
  title: 'Privacy Policy — Monid Claw',
  description: 'Privacy Policy detailing data handling and OAuth session security in Monid Claw.',
};

export default function PrivacyPage() {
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
            href="/terms"
            className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            Terms of Service
          </Link>
        </div>

        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-zinc-50">
            Privacy Policy
          </h1>
          <p className="font-[family-name:var(--font-mono)] text-xs text-zinc-500">
            Effective December 2026 · Monid Claw
          </p>
        </header>

        <div className="space-y-6 text-sm leading-relaxed text-zinc-300">
          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">1. Information We Process</h2>
            <p>
              When you run queries in Monid Claw, your prompts and public creator search parameters
              are sent to our server routes to execute Monid tool calls and generate responses. Run
              history is stored locally in your browser via localStorage.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              2. Connected Social Accounts (TikTok &amp; Instagram)
            </h2>
            <p>
              If you choose to connect a TikTok or Instagram account via OAuth, we retrieve only the
              scoped account identifier, username, and display name required to authenticate your
              outreach session. Access tokens are retained exclusively on the server and linked via
              an HttpOnly, Secure, SameSite=None session cookie.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">3. How Information Is Used</h2>
            <p>
              Connected tokens and creator metadata are used solely to draft personalized outreach
              messages you initiate and to dispatch authorized messages through official provider
              APIs. We never sell, rent, or broker user data or creator datasets to third parties.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-semibold text-zinc-100">
              4. Revoking Access &amp; Data Deletion
            </h2>
            <p>
              You may disconnect your TikTok or Instagram session at any time inside the DM
              composer or the API Setup panel, which immediately removes your stored access token
              from the active server session. You may also revoke app permissions directly from your
              TikTok or Instagram account security settings.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

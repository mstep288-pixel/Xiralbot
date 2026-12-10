import type { Metadata } from 'next';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Monid Claw',
  description: 'Autonomous AI agent console powered by Groq gpt-oss-120b and Monid pay-per-call tool discovery.',
  openGraph: {
    title: 'Monid Claw',
    description: 'Autonomous AI agent console powered by Groq gpt-oss-120b and Monid pay-per-call tool discovery.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Monid Claw',
    description: 'Autonomous AI agent console powered by Groq gpt-oss-120b and Monid pay-per-call tool discovery.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta
          name="tiktok-developers-site-verification"
          content="MHmTqBbngKTwPNBxN3ZLe5p9x3i7Luoj"
        />
      </head>
      <body className="min-h-screen bg-[#09090B] text-zinc-50 antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}

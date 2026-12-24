import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Newsreader, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ISEE Upper Study Master',
  description: 'Master ISEE Upper (Grades 9–12) vocabulary and synonyms with spaced flashcards, Wordbank priorities, and study games.',
  openGraph: {
    title: 'ISEE Upper Study Master',
    description: 'Master ISEE Upper (Grades 9–12) vocabulary and synonyms with spaced flashcards, Wordbank priorities, and study games.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ISEE Upper Study Master',
    description: 'Master ISEE Upper (Grades 9–12) vocabulary and synonyms with spaced flashcards, Wordbank priorities, and study games.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body suppressHydrationWarning className="font-sans antialiased">
        {children}
      </body>
    </html>
  );
}

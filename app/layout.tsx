import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Geist_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/ThemeProvider';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Relay — Cross-Device Clipboard & File Handoff',
  description:
    'Private cross-device clipboard, screenshot, and file handoff workspace with real-time Firebase sync and QR phone pickup.',
  openGraph: {
    title: 'Relay — Cross-Device Clipboard & File Handoff',
    description:
      'Private cross-device clipboard, screenshot, and file handoff workspace with real-time Firebase sync and QR phone pickup.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Relay — Cross-Device Clipboard & File Handoff',
    description:
      'Private cross-device clipboard, screenshot, and file handoff workspace with real-time Firebase sync and QR phone pickup.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${geistMono.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-dvh bento-bg text-ink antialiased transition-colors duration-200"
      >
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

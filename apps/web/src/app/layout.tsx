import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google';

import { WorkspaceProvider } from '@/components/WorkspaceProvider';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://gritlog.vercel.app'),
  applicationName: 'gritlog',
  title: {
    default: 'gritlog — Local-First Gym, Nutrition & Habit OS',
    template: '%s · gritlog',
  },
  description:
    'Train offline on Android. Sync workouts, 897 exercises, routines, macros, habits, and analytics seamlessly to your web dashboard via Google OAuth.',
  keywords: [
    'gritlog',
    'workout tracker',
    'fitness app',
    'offline gym log',
    'habit tracker',
    'macro tracker',
    'Health Connect',
    'local-first',
  ],
  authors: [{ name: 'gritlog', url: 'https://gritlog.vercel.app' }],
  openGraph: {
    type: 'website',
    siteName: 'gritlog',
    url: 'https://gritlog.vercel.app',
    title: 'gritlog — Local-First Gym, Nutrition & Habit OS',
    description:
      'Train offline on Android. Review strength, fuel, habits, and Health Connect vitals on desktop.',
    images: [
      {
        url: '/brand/og.png',
        width: 1200,
        height: 630,
        alt: 'gritlog — Train offline. Review on desktop.',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'gritlog — Local-First Gym, Nutrition & Habit OS',
    description:
      'Train offline on Android. Review strength, fuel, habits, and Health Connect vitals on desktop.',
    images: ['/brand/og.png'],
  },
};

export const viewport: Viewport = {
  colorScheme: 'dark light',
  themeColor: '#0B0C0B',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </body>
    </html>
  );
}

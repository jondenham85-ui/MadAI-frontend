import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import './design.css';
import './nexus.css';
import './mobile-navigation.css';
import { UserProvider } from '@/context/UserContext';
import InstallPrompt from '@/components/layout/InstallPrompt';

const SHOPIFY_API_KEY = process.env.NEXT_PUBLIC_SHOPIFY_API_KEY || '7b4d17e22675f2f9c7fb167bd0b955ab';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#031b1e',
};

export const metadata: Metadata = {
  metadataBase:new URL('https://www.madmadisonai.com'),
  title:{default:'MADSI — AI Workspace for Chat, Tasks & Creation',template:'%s | MADSI'},
  description: 'Meet MADSI, your connected AI workspace for intelligent conversations, task workflows, and creating websites, code, and projects. Start free.',
  applicationName: 'MADSI',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, title: 'MADSI', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [{ url: '/madsi-icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/madsi-icon.svg', type: 'image/svg+xml' }],
  },
  keywords: ['AI workspace', 'AI assistant', 'AI task automation', 'AI website builder', 'AI coding assistant', 'MAD Synthetic Intelligence'],
  alternates: { canonical: '/' },
  openGraph: {
    title: 'MADSI — Think, Build, Move Forward',
    description: 'One connected AI workspace for intelligent chat, task workflows, and creation. Start free with MADSI.',
    url: 'https://www.madmadisonai.com/',
    siteName: 'MADSI',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: 'MADSI — Think, Build, Move Forward', description: 'One connected AI workspace for intelligent chat, task workflows, and creation. Start free.' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="shopify-api-key" content={SHOPIFY_API_KEY} />
        <meta name="shopify-disabled-features" content="fetch" />
        <script src="https://cdn.shopify.com/shopifycloud/app-bridge.js" />
      </head>
      <body><UserProvider><InstallPrompt />{children}</UserProvider></body>
    </html>
  );
}

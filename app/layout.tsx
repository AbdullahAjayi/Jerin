import type { Metadata } from 'next';
import './globals.css';

const SITE_DESCRIPTION =
  'Replace messy copy-pasted group chat lists with one live, conflict-free source of truth.';

export const metadata: Metadata = {
  metadataBase: process.env.NEXT_PUBLIC_APP_URL
    ? new URL(process.env.NEXT_PUBLIC_APP_URL)
    : undefined,
  title: {
    default: 'Jerin',
    template: '%s | Jerin',
  },
  description: SITE_DESCRIPTION,
  openGraph: {
    title: 'Jerin',
    description: SITE_DESCRIPTION,
    siteName: 'Jerin',
    images: [
      {
        url: '/og-image.jpg',
        width: 972,
        height: 1024,
        alt: 'Jerin — One link for the group chat',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Jerin',
    description: SITE_DESCRIPTION,
    images: ['/og-image.jpg'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#FBF9F5] text-[#191716] font-sans selection:bg-[#FDF1EE] selection:text-[#C83E23]">
        {children}
      </body>
    </html>
  );
}

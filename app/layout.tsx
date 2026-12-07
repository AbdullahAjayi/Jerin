import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Jerin',
    template: '%s | Jerin',
  },
  description: 'Shared lists for WhatsApp and group chats.',
  openGraph: {
    title: 'Jerin',
    description: 'Shared lists for WhatsApp and group chats.',
    siteName: 'Jerin',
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

import './globals.css';
import Providers from './providers';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <title>FundForge — Startup-Investor Matching Platform</title>
        <meta name="description" content="Intelligent startup fundraising matched with qualified investor pipelines." />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body suppressHydrationWarning className="bg-slate-950 text-slate-100 antialiased min-h-screen selection:bg-violet-600 selection:text-white">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}

export const metadata = {
  title: 'FundForge',
  description: 'Startup-Investor Matching Platform',
};

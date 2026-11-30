import './globals.css';

export const metadata = {
  title: 'BolMechanic OS — Voice Diagnostic & Billing Copilot',
  description:
    'Production-grade hands-free voice diagnostic and digital job-card billing copilot for Indian auto mechanics.',
  keywords: 'BolMechanic, voice AI, mechanic, OBD-II, diagnostic, Hinglish, billing, garage OS',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark notranslate" translate="no">
      <head>
        <meta name="google" content="notranslate" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"
        />
        <meta name="theme-color" content="#07090d" />
        <link rel="manifest" href="/manifest.json" />
        <link
          rel="icon"
          href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='8' fill='%23f97316'/><path d='M21 7a5 5 0 0 0-6.5 6.5L8 20l4 4 6.5-6.5A5 5 0 0 0 25 11l-3 3-2-2 3-3Z' fill='white'/></svg>"
        />
      </head>
      <body className="antialiased bg-telemetry-grid selection:bg-orange-500/30 selection:text-orange-100 notranslate" translate="no">
        {children}
      </body>
    </html>
  );
}

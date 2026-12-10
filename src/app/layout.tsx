import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";

import { PortalLayout } from "@/components/PortalLayout";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-space-grotesk",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "EGZY Support Center â€” Ticketing Management System",
  description:
    "EGZY Support Center â€” pusat bantuan dan manajemen tiket kendala kiosk: perangkat keras, perangkat lunak, integrasi pembayaran, jaringan, dan layanan teknis.",
  applicationName: "EGZY Care",
  appleWebApp: {
    title: "EGZY Care",
  },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0A",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
        <html lang="id" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{__html:`(function(){try{var t=localStorage.getItem('egzy-theme');var l=t==='light';document.documentElement.classList.toggle('dark',!l);document.documentElement.classList.toggle('light',l);}catch(e){}})();`}} />
      </head>
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} ${jetBrainsMono.variable} bg-background font-sans text-foreground antialiased`}
      >
        <PortalLayout>{children}</PortalLayout>
      </body>
    </html>
  );
}


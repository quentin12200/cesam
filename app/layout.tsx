import CesamShell from "@/components/CesamShell";
import EnvironmentBanner from "@/components/EnvironmentBanner";
import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import "./home-cleanup.css";

const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "GAEC CESAM",
  description: "Gestion de troupeau - Samuel & Céline",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo-cesam.jpg",
    shortcut: "/logo-cesam.jpg",
    apple: "/logo-cesam.jpg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CESAM",
  },
};

// Couleur de la barre du navigateur et de l'app installée (thème « Sapin et lin »).
export const viewport: Viewport = {
  themeColor: "#1f4d45",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${geist.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-gray-100">
        <EnvironmentBanner />
        <CesamShell>{children}</CesamShell>
      </body>
    </html>
  );
}

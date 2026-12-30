import type { Metadata, Viewport } from "next";
import { Cinzel, Geist, Geist_Mono } from "next/font/google";
import { DbBootstrap } from "@/components/providers/db-bootstrap";
import { ServiceWorkerRegistrar } from "@/components/providers/service-worker-registrar";
import { SyncProvider } from "@/components/providers/sync-provider";
import { AchievementWatcher } from "@/components/rpg/achievement-watcher";
import { LevelUpWatcher } from "@/components/rpg/level-up-watcher";
import { ConfirmHost } from "@/components/ui/confirm";
import { Toaster } from "@/components/ui/toast";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

/** Capitales romanas para títulos: el tono «estoico» del tema. */
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://prime.mandragoradev.com"),
  title: { default: "Prime", template: "%s · Prime" },
  description: "Personal OS: gimnasio, hábitos y progreso RPG.",
  applicationName: "Prime",
  appleWebApp: { capable: true, title: "Prime", statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/casco-apple-180.png" },
  // Vista previa al compartir el enlace. La imagen es `opengraph-image.jpg`.
  openGraph: {
    type: "website",
    siteName: "Prime",
    locale: "es",
    title: "Prime",
    description: "Convierte tus hábitos y entrenos en un personaje que sube de nivel.",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0d0c0a",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} antialiased`}>
      <body className="min-h-dvh font-sans">
        <DbBootstrap />
        <SyncProvider />
        <ServiceWorkerRegistrar />
        {children}
        <LevelUpWatcher />
        <AchievementWatcher />
        <Toaster />
        <ConfirmHost />
      </body>
    </html>
  );
}

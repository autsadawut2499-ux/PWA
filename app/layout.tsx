import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai, Outfit } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { APP_CONFIG } from "@/lib/config";
import "./globals.css";

const notoThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-thai",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: APP_CONFIG.name,
  description: APP_CONFIG.description,
  applicationName: APP_CONFIG.name,
  manifest: "/manifest.json?v=4",
  appleWebApp: {
    capable: true,
    title: APP_CONFIG.name,
    statusBarStyle: "black",
  },
  icons: {
    icon: [
      { url: "/icons/a9-favicon-32.png?v=4", sizes: "32x32", type: "image/png" },
      { url: "/icons/a9-icon-192.png?v=4", sizes: "192x192", type: "image/png" },
      { url: "/icons/a9-icon-512.png?v=4", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/icons/a9-favicon-32.png?v=4", sizes: "32x32", type: "image/png" }],
    apple: [{ url: "/icons/a9-apple-touch-icon.png?v=4", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#07111f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${notoThai.variable} ${outfit.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-foreground">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}

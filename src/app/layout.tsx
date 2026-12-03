import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { DaftarkanSW } from "@/components/daftarkan-sw";

// Huruf yang sama dengan aplikasi HP; next/font menyimpannya di server sendiri saat build.
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Asatidz Al-Ikhlas", template: "%s · Asatidz Al-Ikhlas" },
  description: "Portal Tenaga Pengajar Pondok Pesantren Al-Ikhlas Lambuya",
  applicationName: "Asatidz Al-Ikhlas",
  appleWebApp: { capable: true, title: "Asatidz", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/ikon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#18734f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`h-full ${jakarta.variable}`}>
      <body className="min-h-full">
        {children}
        <DaftarkanSW />
      </body>
    </html>
  );
}

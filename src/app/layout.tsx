import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { DaftarkanSW } from "@/components/daftarkan-sw";
import { NAMA_APLIKASI, NAMA_SEKOLAH } from "@/lib/merek";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${NAMA_APLIKASI} · ${NAMA_SEKOLAH}`, template: `%s · ${NAMA_APLIKASI}` },
  description: "Portal Tenaga Pengajar Pondok Pesantren Al-Ikhlas Lambuya",
  applicationName: NAMA_APLIKASI,
  appleWebApp: { capable: true, title: "Al-Ikhlas", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/ikon-tab-32.png", sizes: "32x32", type: "image/png" },
      { url: "/ikon-tab-64.png", sizes: "64x64", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#047857",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`h-full ${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-full">
        {children}
        <DaftarkanSW />
      </body>
    </html>
  );
}

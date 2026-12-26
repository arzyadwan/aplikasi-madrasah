import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aplikasi ini seluruhnya butuh login, jadi semua halaman dirender per permintaan.
  output: "standalone",
  poweredByHeader: false,
  // Jam per semester sudah digantikan rekap bulanan
  redirects: async () => [{ source: "/kepala/jam-mengajar", destination: "/laporan/pegawai", permanent: false }],
  headers: async () => [{
    source: "/:path*",
    headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "same-origin" },
      { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), payment=()" },
    ],
  }],
  serverExternalPackages: ["@prisma/client", "exceljs"],
  experimental: {
    serverActions: {
      // foto selfie dikirim lewat route handler, bukan server action
      bodySizeLimit: "2mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Boleh diganti lewat NEXT_DIST_DIR agar `next build` tidak bentrok dengan `next dev` yang sedang jalan.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  poweredByHeader: false,
  // Header keamanan dasar untuk semua halaman dan API. CSP ketat sengaja belum dipasang (butuh nonce untuk skrip inline Next.js).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};
export default nextConfig;

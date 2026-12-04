import type { NextConfig } from "next";

/**
 * Beveiligingsheaders voor elke response. Ze veranderen niets aan wat een
 * bezoeker ziet; ze laten de browser dingen weigeren die de site niet nodig
 * heeft.
 */
const SECURITY_HEADERS = [
  // Altijd HTTPS, ook bij een volgend bezoek.
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // Raad het bestandstype nooit uit de inhoud.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // De site mag niet in een frame van een andere site worden getoond.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Andere sites zien van welke site een bezoeker komt, niet welke pagina.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Geen camera, microfoon of locatie: de site gebruikt ze niet.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  async redirects() {
    return [
      {
        source: "/blog/:slug",
        destination: "/blogs/:slug",
        permanent: true,
      },
    ];
  },
  // Disable source maps in production to protect code
  productionBrowserSourceMaps: false,
  // Remove console.log in production
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;

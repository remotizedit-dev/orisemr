import type { NextConfig } from "next";

// unsafe-eval only in dev (React Refresh). unsafe-inline stays until nonce-based CSP is added.
const csp = (extraScriptSrc = "") =>
  [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""}${extraScriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https:",
    "connect-src 'self' https: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
    "child-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
    "frame-ancestors 'self'",
  ].join("; ");

// Public marketing pages that load the Meta Pixel (components/landing/MetaPixel.tsx).
const PIXEL_PAGES = ["/", "/demo", "/booking"];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["framer-motion", "motion-dom"],
  serverExternalPackages: ["better-auth", "@neondatabase/serverless", "ws"],
  experimental: {
    staleTimes: {
      dynamic: 30, // Keep dynamic pages cached in client router memory for 30s for instant back/forth navigation
      static: 180, // 3 minutes for static content
    },
  },
  // next/image is not used; an empty allow-list stops /_next/image acting as an open proxy.
  images: {
    remotePatterns: [],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), browsing-topics=()",
          },
          {
            key: "Content-Security-Policy",
            value: csp(),
          },
        ],
      },
      // Listed after "/(.*)" so this CSP wins on these paths only.
      ...PIXEL_PAGES.map((source) => ({
        source,
        headers: [
          {
            key: "Content-Security-Policy",
            value: csp(" https://connect.facebook.net"),
          },
        ],
      })),
    ];
  },
};

export default nextConfig;

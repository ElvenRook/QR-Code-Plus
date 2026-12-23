import type { NextConfig } from "next";

/**
 * Baseline security headers. The Content-Security-Policy (with a nonce) and the
 * Referrer-Policy are set per request in proxy.ts, because the public redirect
 * route /r/* must send "no-referrer" while every other response sends
 * "strict-origin-when-cross-origin" (headers configured here would override
 * the route's own value).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

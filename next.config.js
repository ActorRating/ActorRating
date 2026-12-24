/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_GOOGLE_OAUTH_AVAILABLE:
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? "1" : "",
    NEXT_PUBLIC_FACEOFF_ENABLED:
      process.env.FACEOFF_ENABLED === "false" ||
      process.env.FACEOFF_ENABLED === "0" ||
      process.env.FACEOFF_ENABLED === "off"
        ? "0"
        : "1",
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  // Required for Docker / Coolify: produce `.next/standalone` and run `node server.js`
  // there instead of `next start`, so the same traced server handles cookies and auth.
  output: 'standalone',
  serverExternalPackages: ['@resvg/resvg-js'],
  outputFileTracingRoot: __dirname,
  outputFileTracingIncludes: {
    '/lists': ['./content/lists/**/*'],
    '/lists/[slug]': ['./content/lists/**/*'],
    '/api/agent-markdown': ['./content/lists/**/*'],
    '/api/og/scorecard': ['./public/fonts/**/*'],
    '/api/og/faceoff': ['./public/fonts/**/*'],
    '/api/og': ['./public/fonts/**/*'],
    '/api/og/site': ['./public/fonts/**/*'],
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? {
      exclude: ['error', 'warn'],
    } : false,
  },
  // Enable experimental features for better performance
  experimental: {
    optimizePackageImports: ['react-icons', 'framer-motion', 'lucide-react'],
    // Reduce bundle size by optimizing server components
    optimizeServerReact: true,
    // Lower peak RAM during `next build` on small Coolify VPS (avoids OOM kills).
    webpackMemoryOptimizations: true,
    // Serialise static generation workers — parallel page-data collection OOMs the VPS.
    cpus: 1,
  },
  // Next.js 15.4.8 reads this only at the top level. Under `experimental` it
  // is ignored, and the built-in pattern does not include Googlebot, so async
  // metadata is streamed into <body>. Matching crawlers get title, description,
  // and canonical inside <head> in the initial HTML.
  htmlLimitedBots:
    /Googlebot|AdsBot-Google|Storebot-Google|Google-InspectionTool|GoogleOther|Google-Extended|Mediapartners-Google|AdsBot-Google-Mobile|Bingbot|DuckDuckBot|YandexBot|Baiduspider|Slurp|facebookexternalhit|Twitterbot|LinkedInBot|WhatsApp|Applebot|Applebot-Extended|GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|anthropic-ai|PerplexityBot|AhrefsBot|SemrushBot|MJ12bot|Seobility|Screaming Frog|Sitebulb|Amazonbot|Meta-ExternalAgent|CCBot|PetalBot|Bytespider/,
  // Optimize images
  images: {
    formats: ['image/avif', 'image/webp'],
    // TMDB paths are content-addressed. A day of cache avoids re-optimizing
    // the same poster on every visit. Defaults plus 2560/2880 so a full-bleed
    // 2× still doesn't jump from 2048 straight to 3840.
    minimumCacheTTL: 86400,
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560, 2880, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    remotePatterns: [
      // TMDB actor headshots + movie posters
      {
        protocol: 'https',
        hostname: 'image.tmdb.org',
        pathname: '/t/p/**',
      },
      // CDN if configured
      ...(process.env.CDN_BASE_URL
        ? [{ protocol: 'https', hostname: new URL(process.env.CDN_BASE_URL).hostname }]
        : []),
    ],
  },
  // CDN configuration for static assets (JS, CSS)
  ...(process.env.CDN_BASE_URL && {
    assetPrefix: process.env.CDN_BASE_URL.replace(/\/$/, ''),
  }),

  async redirects() {
    return [
      // Hub renamed Discover; keep /performances/[id] detail routes intact
      {
        source: "/performances",
        destination: "/discover",
        permanent: true,
      },
    ];
  },

  async headers() {
    // Avoid breaking local dev with strict policies. Apply in production only.
    if (process.env.NODE_ENV !== 'production') return []

    // Permissive-but-targeted CSP to prevent breakage:
    // - Allow inline scripts/styles because Next injects inline bootstrap code.
    // - Whitelist the external domains your app actually calls/loads in the browser.
    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",

      // Scripts: Google Analytics / gtag, reCAPTCHA, Turnstile, Vercel Analytics/Speed Insights
      // 'unsafe-eval' helps some Next/runtime tooling and packages; keep with 'unsafe-inline' for Next bootstrap
      // GA4 needs *.googletagmanager.com (not only www) — see https://developers.google.com/tag-platform/security/guides/csp
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.googletagmanager.com https://www.googletagmanager.com https://www.google-analytics.com https://ssl.google-analytics.com https://www.google.com https://www.gstatic.com https://challenges.cloudflare.com https://va.vercel-scripts.com https://cloud.umami.is https://widget.justwatch.com",

      // Styles: inline for Next + Google Fonts CSS
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",

      // Fonts: self/data + Google Fonts
      "font-src 'self' data: https://fonts.gstatic.com",

      // Images: blob for generated previews; TMDB + S3/CDN + GA beacons/pixels
      "img-src 'self' data: blob: https://image.tmdb.org https://actorrating.com https://*.amazonaws.com https://*.google-analytics.com https://www.google-analytics.com https://*.googletagmanager.com https://www.googletagmanager.com https://*.g.doubleclick.net https://www.google.com https://challenges.cloudflare.com https://images.justwatch.com https://widget.justwatch.com",

      // Video/audio previews if ever used
      "media-src 'self' blob: data:",

      // XHR/fetch/WebSocket: GA4 + reCAPTCHA + Turnstile + Formspree + Vercel telemetry + S3
      "connect-src 'self' https://www.google.com https://accounts.google.com https://oauth2.googleapis.com https://*.google-analytics.com https://www.google-analytics.com https://*.analytics.google.com https://analytics.google.com https://*.googletagmanager.com https://www.googletagmanager.com https://*.g.doubleclick.net https://challenges.cloudflare.com https://formspree.io https://va.vercel-scripts.com https://vitals.vercel-insights.com https://insights.vercel.com https://api-js.mixpanel.com https://api.mixpanel.com https://cloud.umami.is https://api-gateway.umami.dev https://*.amazonaws.com",

      // reCAPTCHA + Turnstile + GA/GTM preview iframes
      "frame-src 'self' https://www.google.com https://www.googletagmanager.com https://challenges.cloudflare.com https://widget.justwatch.com",

      "worker-src 'self'",
    ].join('; ')

    return [
      // Hub-only: keep /rate out of the index without forcing noindex onto
      // indexable performance pages under /rate/[movie]/[actor].
      {
        source: '/rate',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, follow' }],
      },
      // /stats is force-dynamic (avoids ISR + no-store layout pitfalls on Coolify);
      // still allow short CDN caching of the HTML response.
      {
        source: '/stats',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=300, stale-while-revalidate=600',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]
  },
}

module.exports = nextConfig
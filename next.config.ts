import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import { readFileSync } from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

// Alleen het echte domein (SITE_URL) mag in Google. Al het andere — *.up.railway.app,
// staging, een site zonder SITE_URL — krijgt noindex. Zie docs/SEO.md.
const siteUrl = process.env.SITE_URL
if (siteUrl && !siteUrl.startsWith('https://')) {
  throw new Error(`SITE_URL moet met https:// beginnen, bv. https://www.klant.nl (nu: "${siteUrl}")`)
}
const siteHost = siteUrl ? new URL(siteUrl).host : undefined

const nextConfig: NextConfig = {
  // De proxy (src/proxy.ts) haalt de slash aan het eind weg, na de redirects uit de admin.
  skipTrailingSlashRedirect: true,
  images: {
    localPatterns: [
      // uploaded media (served through Payload)
      { pathname: '/api/media/file/**' },
      // static design/fallback images shipped in the repo (public/images/**)
      { pathname: '/images/**' },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        ...(siteHost && { missing: [{ type: 'host' as const, value: siteHost.replace(/\./g, '\\.') }] }),
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      // Voorbeeldmodus (draft mode, src/content/preview.ts) nooit in Google, ook niet op het live domein.
      {
        source: '/:path*',
        has: [{ type: 'cookie' as const, key: '__prerender_bypass' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ]
  },
  // 301's van oude URL's (bv. de vorige website) → redirects.json. Zie docs/SEO.md.
  async redirects() {
    return JSON.parse(readFileSync(path.resolve(dirname, 'redirects.json'), 'utf8'))
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })

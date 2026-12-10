import type { NextConfig } from 'next'

const config: NextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          // Other sites can't show these pages in a frame, so they can't trick
          // people into clicking on them (clickjacking). 'self', not 'none':
          // the IDP builder previews the PDF in a frame on this site.
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self'" },
        ],
      },
    ]
  },
}

export default config

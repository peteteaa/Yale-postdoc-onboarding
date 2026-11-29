import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { SiteFooter } from '#/components/SiteFooter'
import { SiteHeader } from '#/components/SiteHeader'
import { getCurrentUser } from '#/lib/auth'

import '../styles.css'

export const metadata: Metadata = {
  title: 'Postdoc Onboarding | Yale University',
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  const user = await getCurrentUser()

  return (
    <html lang="en">
      {/* A column the height of the window, so the footer sits at the bottom of short pages */}
      <body className="flex min-h-dvh flex-col">
        {/* The first Tab stop on every page, so keyboard users can get past
            the header and tabs (WCAG 2.4.1). Hidden until it has focus. */}
        <a
          href="#main-content"
          className="absolute top-2 left-2 z-50 -translate-y-[calc(100%+1rem)] rounded bg-paper px-4 py-2.5 font-semibold text-yale-blue shadow-card focus:translate-y-0"
        >
          Skip to main content
        </a>
        <SiteHeader user={user} />
        {/* tabIndex lets the skip link move focus here, not just scroll */}
        <div id="main-content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  )
}

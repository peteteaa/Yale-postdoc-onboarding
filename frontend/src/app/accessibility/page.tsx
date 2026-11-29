import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Accessibility | Yale University',
}

const SECTION = 'mb-9 max-w-[65ch]'
const H2 = 'mb-3 border-b-2 border-ink pb-2 text-h2'
const LIST = 'grid list-disc gap-2 pl-5'

/**
 * The accessibility statement, linked from the footer on every page. Public,
 * so people can read it before signing in (see proxy.ts).
 */
export default function AccessibilityPage() {
  return (
    <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
      <div className="mb-9 max-w-195">
        <h1 className="mb-2.5 text-h1 text-yale-blue">Accessibility</h1>
        <p className="max-w-[65ch] text-lede text-pretty text-ink-2">
          Postdoc Onboarding should work for everyone, including people who use
          a keyboard, a screen reader, magnification or voice control. We aim to
          meet the Web Content Accessibility Guidelines (WCAG) 2.1 at Level AA.
        </p>
      </div>

      <section aria-labelledby="features-h" className={SECTION}>
        <h2 id="features-h" className={H2}>
          What the site does
        </h2>
        <ul className={LIST}>
          <li>
            Everything works with a keyboard alone. Press Tab to move between
            links, buttons and fields, and the first Tab on each page offers a
            “Skip to main content” link past the header and menu.
          </li>
          <li>
            Whatever has keyboard focus gets a clear blue outline, so you can
            always see where you are.
          </li>
          <li>
            Text and controls meet WCAG AA color contrast, and links are
            underlined so they don’t rely on color alone.
          </li>
          <li>
            Text sizes follow your browser’s font-size setting, and pages still
            work zoomed to 400% or on a screen 320 pixels wide. Wide tables
            scroll sideways on their own instead of the whole page.
          </li>
          <li>
            Pages use headings, landmarks and labeled form fields, so screen
            readers can jump around and say what each control is for. Saved, not
            saved and error messages are announced as they appear.
          </li>
        </ul>
      </section>

      <section aria-labelledby="testing-h" className={SECTION}>
        <h2 id="testing-h" className={H2}>
          How we check
        </h2>
        <ul className={LIST}>
          <li>
            Automated tests (axe) on every page, at desktop and phone widths.
          </li>
          <li>Going through each page using only a keyboard.</li>
          <li>Measuring the contrast of every text and control color.</li>
          <li>
            Checking what screen readers are told about each page: its headings,
            landmarks, and the names of its links, buttons and fields.
          </li>
        </ul>
      </section>

      <section aria-labelledby="known-h" className={SECTION}>
        <h2 id="known-h" className={H2}>
          Known problems
        </h2>
        <ul className={LIST}>
          <li>
            The PDF you download from the IDP builder isn’t tagged, so screen
            readers may read it out of order or not at all. Everything in it is
            also on the IDP builder page, which works with screen readers.
          </li>
        </ul>
      </section>

      <section aria-labelledby="report-h" className={SECTION}>
        <h2 id="report-h" className={H2}>
          Report a problem
        </h2>
        {/* TODO: OPA's contact email or form, once there is one (the footer's
            "Contact OPA" link needs it too) */}
        <p>
          If something on this site doesn’t work for you, tell the Office of
          Postdoctoral Affairs. Say which page you were on and what happened,
          and we’ll fix it or get you the information another way.
        </p>
      </section>

      <p className="text-small text-ink-2">Last reviewed November 2026.</p>
    </main>
  )
}

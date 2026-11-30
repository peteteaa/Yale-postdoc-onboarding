import type { Metadata } from 'next'

import { FirstYearPlan } from '#/components/FirstYearPlan'
import { PLAN_STAGES } from '#/data/firstYearPlan'
import { IDP_QUESTIONS } from '#/data/idp'
import { workbookRefs } from '#/data/workbook'
import {
  idpHref,
  idpQuestionAnchor,
  workbookAnchor,
  workbookHref,
} from '#/lib/anchors'
import { getCurrentUser } from '#/lib/auth'
import { todayInNewHaven } from '#/lib/dates'

export const metadata: Metadata = {
  title: 'My first-year plan | Yale University',
}

/**
 * Throws if a plan step, or an IDP question's "Draws on workbook…" note, links
 * to a workbook number or IDP question that doesn't exist, so a typo fails in
 * development instead of linking nowhere. Runs on the server, so the workbook
 * content isn't sent to the browser for it.
 */
function checkLinks() {
  const valid = new Set([
    ...[...workbookRefs()].map(workbookHref),
    idpHref(),
    ...IDP_QUESTIONS.map((q) => idpHref(q.n)),
  ])
  const links = [
    ...PLAN_STAGES.flatMap((stage) =>
      stage.kind === 'weeks' ? stage.weeks.flatMap((w) => w.links) : [],
    ).map((link) => link.href),
    ...IDP_QUESTIONS.flatMap((q) => q.from ?? []).map(workbookHref),
  ]
  const broken = links.filter((href) => !valid.has(href))
  if (broken.length > 0)
    throw new Error(
      `First-year plan links to missing sections: ${broken.join(', ')}. ` +
        `Workbook anchors look like #${workbookAnchor('3.5.1')}, IDP ones like #${idpQuestionAnchor(1)}.`,
    )
}

export default async function FirstYearPlanPage() {
  if (process.env.NODE_ENV !== 'production') checkLinks()
  // Reading the session cookie renders this on each request, so "today" isn't
  // the day the site was built. proxy.ts sends signed-out visitors to /login.
  await getCurrentUser()
  return <FirstYearPlan today={todayInNewHaven()} />
}

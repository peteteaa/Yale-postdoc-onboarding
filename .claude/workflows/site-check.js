export const meta = {
  name: 'site-check',
  description: 'Run the site locally, check every page for errors, accessibility, layout and broken behavior, and verify each finding',
  whenToUse: 'Before merging or deploying the Yale postdoc onboarding site. args: {port?: number, focus?: string, workDir?: string, maxGroups?: number}',
  phases: [
    { title: 'Prepare', detail: 'find the pages, start the site, set up browser tools and staff previews' },
    { title: 'Check', detail: 'one checker per group of pages' },
    { title: 'Verify', detail: 'reproduce or refute each group’s findings' },
    { title: 'Report', detail: 'clean up, merge and rank what was confirmed' },
  ],
}

// args may arrive as a JSON string depending on the caller.
const ARGS =
  typeof args === 'string'
    ? (() => { try { return JSON.parse(args) } catch (e) { return {} } })()
    : args || {}
const PORT = ARGS.port || 3130
// Inside node_modules so git ignores it and it survives between runs.
const WORK = ARGS.workDir || 'frontend/node_modules/.cache/site-check'
const FOCUS = ARGS.focus || ''
const MAX_GROUPS = Math.min(ARGS.maxGroups || 4, 4)
const PREVIEW_DIR = 'frontend/src/app/auth/site-check'

const RULES = `
Ground rules (all agents):
- Work from the repo root. The app is Next.js 16 in frontend/. Supabase is the PRODUCTION project, so:
  never sign in as a real person, never create accounts other than the one shared guest session,
  and never submit anything that writes to the database except as that guest. By design, guests can save their
  own workbook and IDP answers (only their own rows) but not a profile or checklist progress; that isn't a bug.
  Clear anything you typed as the guest when you're done with it.
- If Supabase requests fail with network errors (ENETUNREACH, fetch failed, timeouts), that's this machine's
  connection, not a site bug: retry, and list what you couldn't check.
- Don't edit, create or delete files under frontend/src except inside ${PREVIEW_DIR}/. Don't commit, push or install
  anything into frontend/package.json. Tools live in ${WORK}/.
- Don't run "next upgrade" or act on upgrade notices that next dev prints.
- Ignore the Next.js dev overlay and its "Issues"/"Insight" badge in the corner: it isn't part of the site.`

const FINDINGS = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string', description: 'The problem in one plain sentence' },
          page: { type: 'string', description: 'Route, e.g. /checklist, or "all pages"' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
          category: {
            type: 'string',
            enum: ['runtime-error', 'accessibility', 'layout', 'broken-link', 'functional', 'logic', 'content'],
          },
          evidence: { type: 'string', description: 'What you observed: error text, axe rule id, measurements' },
          repro: { type: 'string', description: 'Exact steps or the script command that shows it' },
          file: { type: 'string', description: 'Repo-relative source file most likely at fault, or ""' },
          line: { type: 'number', description: '1-indexed line, or 0 if unknown' },
          fix: { type: 'string', description: 'Suggested fix in one or two sentences' },
        },
        required: ['title', 'page', 'severity', 'category', 'evidence', 'repro', 'file', 'line', 'fix'],
      },
    },
    checked: { type: 'array', items: { type: 'string' }, description: 'Every URL actually checked' },
    notChecked: { type: 'array', items: { type: 'string' }, description: 'Anything in scope you could not check, and why' },
  },
  required: ['findings', 'checked', 'notChecked'],
}

const PREPARE = {
  type: 'object',
  properties: {
    ok: { type: 'boolean', description: 'false if the site or tools could not be set up' },
    problems: { type: 'array', items: { type: 'string' } },
    baseUrl: { type: 'string' },
    groups: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          pages: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                route: { type: 'string', description: 'The real route, e.g. /admin/events' },
                url: { type: 'string', description: 'Full URL to load: the real page, or its preview' },
                auth: { type: 'string', enum: ['none', 'guest'] },
                preview: { type: 'boolean', description: 'true if url is a sample-data preview of a staff page' },
                sourceFiles: { type: 'array', items: { type: 'string' } },
              },
              required: ['route', 'url', 'auth', 'preview', 'sourceFiles'],
            },
          },
        },
        required: ['name', 'pages'],
      },
    },
  },
  required: ['ok', 'problems', 'baseUrl', 'groups'],
}

const VERDICTS = {
  type: 'object',
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          index: { type: 'number', description: 'Index of the finding in the list you were given' },
          confirmed: { type: 'boolean' },
          reason: { type: 'string', description: 'What you ran or read that confirms or refutes it' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'], description: 'Corrected severity if confirmed' },
        },
        required: ['index', 'confirmed', 'reason', 'severity'],
      },
    },
  },
  required: ['verdicts'],
}

const REPORT = {
  type: 'object',
  properties: {
    issues: {
      type: 'array',
      description: 'Confirmed issues, merged by root cause, most severe first',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor'] },
          category: { type: 'string' },
          pages: { type: 'array', items: { type: 'string' } },
          file: { type: 'string' },
          line: { type: 'number' },
          evidence: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['title', 'severity', 'category', 'pages', 'file', 'line', 'evidence', 'fix'],
      },
    },
    cleanup: { type: 'string', description: 'What was stopped and deleted, and what git status shows afterwards' },
  },
  required: ['issues', 'cleanup'],
}

const cleanupSteps = `
Clean up after the check:
1. Stop the dev server on port ${PORT} that the check started: kill whatever "lsof -ti tcp:${PORT}" lists, if it is a next dev process.
2. Delete ${PREVIEW_DIR}/ and frontend/.next/dev/types (Next.js regenerates the types; stale entries for the deleted previews break tsc).
3. Run "git status --short" and confirm nothing the check created is left. Report anything else it shows without touching it.
Leave ${WORK}/ in place so the next run is faster.`

phase('Prepare')
const prep = await agent(
  `Prepare a local check of the whole site.${RULES}
${FOCUS ? `\nThe user wants this run focused on: ${FOCUS}. Include only the pages that matter for that, plus anything they depend on.\n` : ''}
1. Pages. List every route from frontend/src/app/**/page.tsx and decide who can see it, using frontend/src/proxy.ts and
   frontend/src/app/admin/layout.tsx: public (no sign-in), signed in (a guest session works), or staff only.
   Dynamic routes need real ids: read frontend/src/data/workbook.ts for module and section ids; pick at least one of each.

2. Tools in ${WORK}/ (create it). Use system Chrome at "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
   with puppeteer-core (npm install into ${WORK}, not the app). axe-core is at frontend/node_modules/axe-core/axe.min.js.
   Use node from $HOME/.nvm/versions/node/v22.23.5/bin (the default node is too old). If the tools already exist from an
   earlier run and work, reuse them. Write:
   - ${WORK}/browser.mjs exporting openPage({ url, auth: 'none'|'guest', width }) → { browser, page }, loading the guest
     cookies from ${WORK}/guest-cookies.json when auth is 'guest'. Fresh temporary Chrome profile per call.
   - ${WORK}/qa.mjs: "node qa.mjs --auth guest|none --widths 320,375,1280 --out result.json URL [URL...]". For each URL
     and width, record: HTTP status and final URL (to catch redirects), title, h1 count, console errors and warnings,
     uncaught page errors, failed requests (status >= 400 or network failure; skip the Next dev overlay's own requests),
     axe results for wcag2a, wcag2aa, wcag21a and wcag21aa (impact, rule id, help, up to 5 node targets), horizontal
     overflow (scrollWidth vs innerWidth, plus the widest elements), links whose href is "#" or empty, controls with no
     accessible name, and a full-page screenshot saved under ${WORK}/shots/. Exclude the dev overlay (nextjs-portal) from axe.
   - ${WORK}/login-guest.mjs: opens /login, clicks "Continue as guest", waits for Home, saves cookies to guest-cookies.json.

3. Start the site: in frontend/, run next dev on port ${PORT} in the background with the node 22 PATH above, logging to
   ${WORK}/dev.log. If the port is busy with something that isn't this repo's dev server, use the next free port.
   If next dev exits after printing a security upgrade notice, start it again (don't upgrade). Wait until /login
   answers 200. Then run login-guest.mjs ONCE (each run creates one guest account in Supabase) and check that / loads
   signed in.

4. Staff previews. Staff pages need an admin sign-in, which this check doesn't have. For each staff page, make a temporary
   preview at ${PREVIEW_DIR}/<name>/page.tsx: a 'use client' page whose first line is the comment
   "// TEMPORARY site-check preview. Deleted by the site-check workflow." It renders the same view component the real
   page renders (from frontend/src/components/Admin.tsx, AdminPostdoc.tsx, ResourcesEditor.tsx and so on), wrapped in
   AdminShell, with realistic sample data that matches the types in frontend/src/data/ and frontend/src/lib/, and no-op
   async functions for any save prop. Include edge cases where cheap: an empty list, a long name, someone overdue,
   someone without appointment details. Load each preview once to make sure it renders. The real staff routes should
   still be checked as the guest, where they show the "OPA staff only" page.

5. Groups. Split the pages into at most ${MAX_GROUPS} groups of related pages (for example sign-in and public pages;
   Home, Checklist and Settings; Workbook and IDP; Events and Resources; staff pages). Give each page its URL (real or
   preview), auth, and the source files behind it (page, components, data and lib files it uses).

Return ok=false with the problems if the site or tools can't be set up; otherwise ok=true and the groups.`,
  { label: 'prepare', phase: 'Prepare', schema: PREPARE, effort: 'medium' },
)

if (!prep || !prep.ok || !prep.groups?.length) {
  log(`Setup failed: ${prep ? prep.problems.join('; ') : 'the prepare agent died'}`)
  phase('Report')
  const cleanup = await agent(`A site check failed during setup. ${cleanupSteps}\nReturn an empty issues list.`, {
    label: 'cleanup',
    phase: 'Report',
    schema: REPORT,
    model: 'sonnet',
    effort: 'medium',
  })
  return { ok: false, problems: prep ? prep.problems : ['prepare agent died'], cleanup: cleanup?.cleanup }
}

const groups = prep.groups.slice(0, MAX_GROUPS)
if (prep.groups.length > MAX_GROUPS) {
  log(`Only checking the first ${MAX_GROUPS} of ${prep.groups.length} groups: ${prep.groups.slice(MAX_GROUPS).map((g) => g.name).join(', ')} skipped`)
}
log(`Site at ${prep.baseUrl}; ${groups.reduce((n, g) => n + g.pages.length, 0)} pages in ${groups.length} groups`)

const describe = (group) =>
  group.pages
    .map((p) => `- ${p.route}: ${p.url} (auth: ${p.auth}${p.preview ? ', sample-data preview of a staff page' : ''})\n  source: ${p.sourceFiles.join(', ')}`)
    .join('\n')

const results = await pipeline(
  groups,
  (group) =>
    agent(
      `Check these pages of the Yale postdoc onboarding site for real problems a postdoc or OPA staff member would hit.${RULES}
${FOCUS ? `\nThis run is focused on: ${FOCUS}. Look hardest there.\n` : ''}
The site is running at ${prep.baseUrl}. Tools are in ${WORK}/ (run them with node from $HOME/.nvm/versions/node/v22.23.5/bin):
qa.mjs (automated checks; usage at the top of the file), browser.mjs (openPage for your own scripts), and the shared guest
cookies. Don't sign in again. Server logs: ${WORK}/dev.log. Put your own scripts and output in ${WORK}/${group.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}/.

Pages (${group.name}):
${describe(group)}

Do all of these:
1. Run qa.mjs on every page at 320, 375 and 1280 px. Treat axe "serious"/"critical" results, console or page errors,
   failed requests, sideways scrolling at 320px, and unexpected redirects as findings.
2. Use each page like a person would, with your own puppeteer scripts: filters, search, buttons, links, the phone menu,
   forms with empty and invalid input, and Tab through the page checking focus is visible and nothing is skipped or
   trapped. Check empty, error and edge states where the page has them.
3. Read the source files and look for logic bugs these pages would show: dates and time zones (the site uses New Haven
   time), counts and percentages, wrong text for singular/plural, states that can't be reached, data that's dropped.
   Only report a code-reading bug if you can say what the user would see.
4. Check ${WORK}/dev.log for server errors these pages caused.

Report each distinct problem once, with evidence and a repro another agent can run. Don't report: placeholder links
that have a TODO comment next to them in the code (report them together as one minor "content" finding at most),
known limitations listed on /accessibility, or style preferences. If you find nothing, return an empty findings list.`,
      { label: `check:${group.name}`, phase: 'Check', schema: FINDINGS, model: 'sonnet', effort: 'medium' },
    ),
  async (found, group) => {
    if (!found) return { group: group.name, confirmed: [], refuted: [], checked: [], notChecked: ['checker died'] }
    if (found.findings.length === 0) {
      return { group: group.name, confirmed: [], refuted: [], checked: found.checked, notChecked: found.notChecked }
    }
    const list = found.findings
      .map((f, i) => `[${i}] (${f.severity}, ${f.category}) ${f.page}: ${f.title}\n    evidence: ${f.evidence}\n    repro: ${f.repro}\n    file: ${f.file}:${f.line}`)
      .join('\n')
    const judged = await agent(
      `Another agent reported these problems on the Yale postdoc onboarding site. Try to REFUTE each one.${RULES}
The site is running at ${prep.baseUrl}; tools and guest cookies are in ${WORK}/ (node from $HOME/.nvm/versions/node/v22.23.5/bin).

For each finding, run its repro yourself (or a better one) and read the code it points at. Confirm it only if you saw the
problem yourself and it would affect a real user. Refute it if it doesn't reproduce, if it only happens in the dev
overlay or in a sample-data preview's fake data (not in the real component), if the code already handles it, or if it's a
style preference. If unsure, refute. Correct the severity: blocker = a page or task doesn't work; major = works but wrong,
inaccessible, or confusing for many people; minor = small or rare.

Findings:
${list}`,
      { label: `verify:${group.name}`, phase: 'Verify', schema: VERDICTS, effort: 'medium' },
    )
    const verdicts = new Map((judged?.verdicts || []).map((v) => [v.index, v]))
    const confirmed = []
    const refuted = []
    found.findings.forEach((f, i) => {
      const v = verdicts.get(i)
      if (v && v.confirmed) confirmed.push({ ...f, severity: v.severity, verified: v.reason })
      else refuted.push({ title: f.title, page: f.page, reason: v ? v.reason : 'not verified' })
    })
    return { group: group.name, confirmed, refuted, checked: found.checked, notChecked: found.notChecked }
  },
)

const done = results.filter(Boolean)
const confirmed = done.flatMap((r) => r.confirmed)
const refuted = done.flatMap((r) => r.refuted)
log(`${confirmed.length} confirmed, ${refuted.length} refuted`)

phase('Report')
const report = await agent(
  `A site check of the Yale postdoc onboarding site has finished.${RULES}
${cleanupSteps}

Then merge these confirmed findings by root cause (one fix that solves several = one issue, listing every page), keep the
most severe severity, and order them blocker, major, minor. Don't add new findings and don't drop confirmed ones.

Confirmed findings:
${JSON.stringify(confirmed, null, 1)}`,
  { label: 'report', phase: 'Report', schema: REPORT, model: 'sonnet', effort: 'medium' },
)

return {
  ok: true,
  baseUrl: prep.baseUrl,
  issues: report ? report.issues : confirmed,
  refuted,
  checked: done.flatMap((r) => r.checked),
  notChecked: done.flatMap((r) => r.notChecked),
  skippedGroups: prep.groups.slice(MAX_GROUPS).map((g) => g.name),
  cleanup: report ? report.cleanup : 'report agent died: stop the dev server and delete the previews by hand',
}

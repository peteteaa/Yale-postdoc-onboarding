'use client'

import { saveIdpAnswers } from '#/app/idp/actions'
import { SaveMessage, useAutosave } from '#/components/Autosave'
import { BUSY, GHOST_BUTTON, INPUT, PRIMARY_BUTTON } from '#/components/Form'
import { StatusIcon } from '#/components/StatusIcon'
import type {
  IdpAnswers,
  IdpMapField,
  IdpPart,
  IdpQuestion,
  IdpStage,
  IdpTextField,
} from '#/data/idp'
import {
  ANNUAL_ACKNOWLEDGEMENT,
  ANNUAL_CHECKIN_KEY,
  ANNUAL_CHECKIN_PROMPT,
  ANNUAL_DEV_GOALS,
  ANNUAL_INTRO,
  ANNUAL_MENTOR_LABEL,
  ANNUAL_SECTIONS,
  IDP_ACKNOWLEDGEMENT,
  IDP_ALIGNMENT,
  IDP_INTRO,
  IDP_PARTS,
  IDP_QUESTIONS,
  IDP_STAGES,
  IDP_SUMMARY,
  IDP_TIMELINE,
  MAX_IDP_ANSWER_LENGTH,
  SIX_MONTH_COMMENTS_KEY,
  SIX_MONTH_COMMENTS_PROMPT,
  SIX_MONTH_INTRO,
  SIX_MONTH_QUESTIONS,
  annualGoalKey,
  annualKey,
  annualMentorKey,
  idpFieldId,
  idpPartStatus,
  sixMonthMentorKey,
  sixMonthUpdateKey,
  withIdpFields,
} from '#/data/idp'
import { formatDate, parseDate, todayInNewHaven } from '#/lib/dates'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/** A built PDF waiting in the preview dialog. */
type Preview = { url: string; fileName: string }

const CARD = 'rounded border border-card-line bg-paper p-4.5 shadow-card md:p-6'
const TEXTAREA = `${INPUT} block min-h-21 resize-y`
const MENTOR_TEXTAREA = `${TEXTAREA} bg-wash`
const MENTOR_PLACEHOLDER =
  'Add after you talk with your mentor, or leave blank for them to write on the PDF'
const SMALL_LABEL =
  'mb-1.5 block text-label font-semibold tracking-label text-ink-2 uppercase'

const STATUS_TEXT = {
  done: 'Done',
  'in-progress': 'In progress',
  'not-started': 'Not started',
} as const

/** The link to one page of the builder. */
export const idpPartHref = (partId: string) => `/idp?part=${partId}`

/** The page to focus when it opens, after clicking Previous or Next. */
let focusOnArrival: string | null = null

/**
 * The 3-month, 6-month and annual IDPs (the ones OPA staff haven't hidden) as
 * forms, split into pages like the workbook, with a button that turns the
 * current IDP into a PDF to share with your mentor.
 */
export function IdpBuilder({
  userId,
  savedAnswers,
  loadError,
  defaultName,
  stages,
  partId,
}: {
  /** Whose answers these are. */
  userId: string | null
  savedAnswers: IdpAnswers
  /** Set when the saved answers couldn't be loaded. */
  loadError: boolean
  defaultName: string
  /** The IDPs to show. The 3-month IDP is always one of them. */
  stages: IdpStage[]
  /** The page to show, from ?part=. Unknown ids show the first page. */
  partId?: string
}) {
  // One page shows at a time, so one save covers them all. The save message
  // is on the page you're on.
  const autosave = useAutosave<string>('idp', userId, saveIdpAnswers)
  // TODO: fill in answers from the workbook sections each question draws on.
  const [answers, setAnswers] = useState<IdpAnswers>(() => {
    // What they changed earlier in this tab goes back over the saved answers:
    // it may not have saved yet, or this may be an older copy of the page.
    const latest = withIdpFields(savedAnswers, autosave.changed)
    // Start with their name until they've saved one of their own.
    return { ...latest, postdocName: latest.postdocName || defaultName }
  })
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const [preview, setPreview] = useState<Preview | null>(null)

  const shownStages = IDP_STAGES.filter((st) => stages.includes(st.id))
  const parts = IDP_PARTS.filter((p) => stages.includes(p.stage))
  // A hidden or unknown page shows the first one.
  const index = Math.max(
    0,
    parts.findIndex((p) => p.id === partId),
  )
  const part = parts[index]
  const stage = shownStages.find((st) => st.id === part.stage)!

  const setField = (field: IdpTextField, value: string) => {
    setAnswers((prev) => ({ ...prev, [field]: value }))
    autosave.queueSave(idpFieldId(field), value)
  }
  const setMapped = (map: IdpMapField, id: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [map]: { ...prev[map], [id]: value } }))
    autosave.queueSave(idpFieldId(map, id), value)
  }

  const openPreview = async () => {
    setExporting(true)
    setExportError(false)
    try {
      // Loaded on demand: the PDF library is too big to send with the page.
      const { buildIdpPdf, idpPdfFileName } =
        await import('#/components/IdpPdf')
      const blob = await buildIdpPdf(
        stage.id,
        answers,
        formatDate(parseDate(todayInNewHaven()), true),
      )
      setPreview({
        url: URL.createObjectURL(blob),
        fileName: idpPdfFileName(stage.id, answers),
      })
    } catch (error) {
      console.error('Building the IDP PDF failed:', error)
      setExportError(true)
    } finally {
      setExporting(false)
    }
  }

  const downloadRef = useRef<HTMLButtonElement>(null)
  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url)
    // Remove the dialog first: until it's gone the rest of the page is inert
    // and can't take focus. Then put focus back where it was (WCAG 2.4.3).
    flushSync(() => setPreview(null))
    downloadRef.current?.focus()
  }

  const downloadButton = (
    <div className="grid justify-items-start gap-2">
      <button
        ref={downloadRef}
        type="button"
        onClick={openPreview}
        disabled={exporting}
        className={`${PRIMARY_BUTTON} ${BUSY}`}
      >
        {exporting ? 'Building PDF…' : `Download ${stage.shortTitle} PDF`}
      </button>
      {exportError && (
        <p role="alert" className="text-small font-semibold text-late">
          The PDF couldn’t be built. Try again.
        </p>
      )}
    </div>
  )

  const text = (field: IdpTextField) => answers[field]
  const mapped = (map: IdpMapField, id: string) => answers[map][id] ?? ''

  let body: ReactNode
  switch (part.id) {
    case 'details':
      body = (
        <>
          <p className="mb-5 max-w-[70ch] text-pretty text-ink-2">
            These go at the top of all three IDPs.
          </p>
          <div className="grid gap-4.5 md:grid-cols-2">
            <TextInput
              id="idp-postdoc"
              label="Postdoctoral Associate/Fellow (Name)"
              value={text('postdocName')}
              onChange={(v) => setField('postdocName', v)}
            />
            <TextInput
              id="idp-mentor"
              label="Faculty/Research Mentor (Name)"
              value={text('mentorName')}
              onChange={(v) => setField('mentorName', v)}
            />
            <TextInput
              id="idp-department"
              label="Department"
              value={text('department')}
              onChange={(v) => setField('department', v)}
            />
          </div>
        </>
      )
      break

    case 'guidance':
      body = (
        <>
          <Description>{IDP_INTRO.guidance}</Description>
          <p className="mb-6 text-small font-semibold">{IDP_INTRO.deadline}</p>
          <ol className="grid gap-8">
            {IDP_QUESTIONS.map((question) => (
              <QuestionField
                key={question.id}
                question={question}
                response={mapped('responses', question.id)}
                mentorInput={mapped('mentorInput', question.id)}
                onResponse={(v) => setMapped('responses', question.id, v)}
                onMentorInput={(v) => setMapped('mentorInput', question.id, v)}
              />
            ))}
          </ol>
        </>
      )
      break

    case 'alignment':
      body = (
        <>
          <Description>
            If you did not get an opportunity to discuss the areas below in your
            first few weeks of your postdoc training, take the opportunity to do
            so now. If you have already discussed any/all of these areas, take a
            few minutes to revisit and make any changes as needed.
          </Description>
          <div className="grid gap-6">
            {IDP_ALIGNMENT.map((row) => (
              <TextArea
                key={row.id}
                id={`idp-align-${row.id}`}
                label={row.question}
                rows={2}
                placeholder="Notes from discussion"
                value={mapped('alignment', row.id)}
                onChange={(v) => setMapped('alignment', row.id, v)}
              />
            ))}
          </div>
        </>
      )
      break

    case 'summary':
      body = (
        <>
          <Description>{IDP_SUMMARY.intro}</Description>
          <BulletList items={IDP_SUMMARY.schedule} />
          <h4 className="mt-5 mb-1.5 font-sans text-h4 font-bold">
            Individual and Mutual Commitments
          </h4>
          <BulletList items={IDP_SUMMARY.commitments} />
          <div className="mt-6">
            <TextArea
              id="idp-summary-notes"
              label="Additional notes"
              rows={3}
              value={text('summaryNotes')}
              onChange={(v) => setField('summaryNotes', v)}
            />
          </div>
        </>
      )
      break

    case 'acknowledgement':
      body = (
        <Acknowledgement text={IDP_ACKNOWLEDGEMENT} when="3-month">
          {downloadButton}
        </Acknowledgement>
      )
      break

    case 'six-month-guidance':
      body = (
        <>
          <Description>{SIX_MONTH_INTRO.lede}</Description>
          <ol className="mb-6 grid list-decimal gap-1 pl-5">
            {SIX_MONTH_INTRO.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <Description>{IDP_INTRO.guidance}</Description>
          <h4 className="mb-3 font-sans text-h4 font-bold">
            IDP Development and Review Timeline
          </h4>
          <Timeline highlight="6 Months" />
        </>
      )
      break

    case 'six-month-updates':
      body = (
        <>
          <Description>
            Each question shows what you and your mentor wrote in your 3-Month
            IDP, so you can say what’s changed since.
          </Description>
          <ol className="grid gap-10">
            {SIX_MONTH_QUESTIONS.map((q) => {
              const initial = IDP_QUESTIONS.find((iq) => iq.id === q.id)!
              const updateKey = sixMonthUpdateKey(q.id)
              const mentorKey = sixMonthMentorKey(q.id)
              return (
                <li key={q.id}>
                  <h4 className="mb-1 font-sans text-task-title font-semibold">
                    {initial.title}
                  </h4>
                  <p className="mb-3 text-pretty text-ink-2 italic">
                    {initial.prompt}
                  </p>
                  <InitialAnswer
                    response={mapped('responses', q.id)}
                    mentorInput={mapped('mentorInput', q.id)}
                  />
                  <div className="mt-4 grid gap-4">
                    <TextArea
                      id={`idp-6m-${updateKey}`}
                      label={q.update}
                      rows={4}
                      value={mapped('sixMonth', updateKey)}
                      onChange={(v) => setMapped('sixMonth', updateKey, v)}
                    />
                    <TextArea
                      id={`idp-6m-${mentorKey}`}
                      label={q.mentor}
                      rows={2}
                      mentor
                      value={mapped('sixMonth', mentorKey)}
                      onChange={(v) => setMapped('sixMonth', mentorKey, v)}
                    />
                  </div>
                </li>
              )
            })}
          </ol>
        </>
      )
      break

    case 'six-month-comments':
      body = (
        <>
          <TextArea
            id="idp-6m-comments"
            label={SIX_MONTH_COMMENTS_PROMPT}
            rows={4}
            value={mapped('sixMonth', SIX_MONTH_COMMENTS_KEY)}
            onChange={(v) => setMapped('sixMonth', SIX_MONTH_COMMENTS_KEY, v)}
          />
          <div className="mt-8 border-t border-card-line pt-6">
            <p className="mb-4 max-w-[70ch] text-small text-pretty text-ink-2">
              Share the PDF with your mentor and add their input before you
              finalize it.
            </p>
            {downloadButton}
          </div>
        </>
      )
      break

    case 'annual-about':
      body = (
        <>
          <h4 className="mb-1.5 font-sans text-h4 font-bold">
            Purpose and Scope
          </h4>
          <Description>{ANNUAL_INTRO.purpose}</Description>
          <div className="mb-6 grid gap-5 md:grid-cols-2">
            <div>
              <h4 className="mb-1.5 font-sans text-h4 font-bold">
                What this IDP is not
              </h4>
              <BulletList items={IDP_INTRO.isNot} />
            </div>
            <div>
              <h4 className="mb-1.5 font-sans text-h4 font-bold">
                What this IDP is
              </h4>
              <BulletList items={IDP_INTRO.is} />
            </div>
          </div>
          <p className="mb-6 w-fit max-w-full rounded bg-wash px-3.5 py-3 text-small text-ink-2">
            <strong className="text-ink">Estimated time:</strong>{' '}
            {ANNUAL_INTRO.estimatedTime}
          </p>
          <h4 className="mb-1.5 font-sans text-h4 font-bold">
            Institutional Expectations for IDP Use and Review Cycle
          </h4>
          <Description>{ANNUAL_INTRO.expectations}</Description>
          <Timeline highlight="9 Months" />
          <p className="mt-4 max-w-[70ch] text-pretty">{ANNUAL_INTRO.cycle}</p>
        </>
      )
      break

    case 'annual-acknowledgement':
      body = (
        <>
          <h4 className="mb-3 font-sans text-h4 font-bold">
            To be completed together
          </h4>
          <TextArea
            id="idp-annual-checkin"
            label={ANNUAL_CHECKIN_PROMPT}
            rows={2}
            value={mapped('annual', ANNUAL_CHECKIN_KEY)}
            onChange={(v) => setMapped('annual', ANNUAL_CHECKIN_KEY, v)}
          />
          <h4 className="mt-6 mb-1.5 font-sans text-h4 font-bold">
            Individual and Mutual Commitments
          </h4>
          <BulletList items={IDP_SUMMARY.commitments} />
          <div className="mt-6">
            <Acknowledgement text={ANNUAL_ACKNOWLEDGEMENT} when="annual">
              {downloadButton}
            </Acknowledgement>
          </div>
        </>
      )
      break

    default: {
      // Annual IDP sections A–D
      const section = ANNUAL_SECTIONS.find(
        (sec) => `annual-${sec.id}` === part.id,
      )!
      const mentorKey = annualMentorKey(section.id)
      body = (
        <>
          <Description>{section.intro}</Description>
          <ol className="grid list-decimal gap-6 pl-5 marker:font-semibold">
            {section.items.map((item) => {
              const key = annualKey(section.id, item.id)
              return (
                <li key={item.id}>
                  <TextArea
                    id={`idp-annual-${key}`}
                    label={item.title}
                    hint={item.prompt}
                    rows={3}
                    value={mapped('annual', key)}
                    onChange={(v) => setMapped('annual', key, v)}
                  />
                </li>
              )
            })}
            {section.id === 'b' && (
              <li>
                <DevelopmentGoals
                  value={(key) => mapped('annual', key)}
                  onChange={(key, v) => setMapped('annual', key, v)}
                />
              </li>
            )}
          </ol>
          <div className="mt-8">
            <TextArea
              id={`idp-annual-${mentorKey}`}
              label={ANNUAL_MENTOR_LABEL}
              rows={3}
              mentor
              value={mapped('annual', mentorKey)}
              onChange={(v) => setMapped('annual', mentorKey, v)}
            />
          </div>
        </>
      )
    }
  }

  return (
    <main className="mx-auto max-w-page px-4 pt-6 pb-12 md:px-10 md:pt-10 md:pb-18">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="max-w-195">
          <h1 className="mb-2.5 text-h1 text-yale-blue">IDP builder</h1>
          <p className="max-w-[65ch] text-lede text-pretty text-ink-2">
            {shownStages.length > 1
              ? `Your Individual Development Plans for the first year: ${listOf(shownStages.map((st) => `the ${st.title}`))}.`
              : 'Your Individual Development Plan for your first three months.'}{' '}
            Fill {shownStages.length > 1 ? 'each one' : 'it'} in, download it as
            a PDF, and share it with your mentor before you meet.
          </p>
        </div>
        {!loadError && downloadButton}
      </div>
      <p className="mb-10 w-fit max-w-full rounded bg-wash px-3.5 py-3 text-small text-ink-2">
        Nothing is shared until you send the PDF yourself.
      </p>

      <div className="lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        <TableOfContents
          stages={shownStages}
          parts={parts}
          current={index}
          answers={answers}
        />
        <div>
          {/* Without the saved answers, saving would overwrite them, so don't show the form. */}
          {loadError ? (
            <p role="alert" className="rounded bg-wash px-4 py-3">
              Your answers couldn’t be loaded right now. Try again in a few
              minutes.
            </p>
          ) : (
            <>
              <h2 className="mb-4 text-h2">{stage.title}</h2>
              <PartCard part={part}>
                {body}
                <SaveMessage
                  status={autosave.status}
                  onRetry={autosave.saveNow}
                />
                <Pager parts={parts} index={index} />
              </PartCard>
            </>
          )}
        </div>
      </div>

      {preview && <PdfPreview preview={preview} onClose={closePreview} />}
    </main>
  )
}

/**
 * Every page, under its IDP, with the current one marked. Beside the page on
 * wide screens; behind an "All sections" button on narrow ones. Like the
 * workbook's.
 */
function TableOfContents({
  stages,
  parts,
  current,
  answers,
}: {
  stages: typeof IDP_STAGES
  parts: IdpPart[]
  current: number
  answers: IdpAnswers
}) {
  const [open, setOpen] = useState(false)
  // Close the list on moving to another page, including with Back later.
  const [openedOn, setOpenedOn] = useState(current)
  if (current !== openedOn) {
    setOpenedOn(current)
    setOpen(false)
  }
  const toggle = useRef<HTMLButtonElement>(null)

  return (
    <nav
      aria-label="IDP sections"
      className="mb-8 border-y border-line lg:sticky lg:top-6 lg:mb-0 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:border-0"
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls="idp-sections"
        onClick={() => setOpen(!open)}
        className="flex min-h-12.5 w-full cursor-pointer items-center justify-between gap-4 text-medium font-semibold lg:hidden"
      >
        All sections
        <span className="font-normal text-ink-2">
          {current + 1} of {parts.length}
        </span>
      </button>
      <ol
        id="idp-sections"
        className={`${open ? 'grid' : 'hidden'} gap-5 pt-2 pb-5 lg:grid lg:p-0`}
      >
        {stages.map((stage) => (
          <li key={stage.id}>
            <p className="mb-1.5 text-label font-semibold tracking-label text-ink-2 uppercase">
              {stage.title}
            </p>
            <ol className="grid gap-0.5">
              {parts
                .filter((part) => part.stage === stage.id)
                .map((part) => {
                  const status = idpPartStatus(part, answers)
                  const isCurrent = parts[current] === part
                  return (
                    <li key={part.id}>
                      <Link
                        href={idpPartHref(part.id)}
                        scroll={false}
                        aria-current={isCurrent ? 'page' : undefined}
                        onClick={() => {
                          // On narrow screens, close the list and keep focus
                          // where it was opened from, not on a hidden link.
                          if (open) {
                            setOpen(false)
                            toggle.current?.focus()
                          }
                        }}
                        className="flex gap-2.5 rounded px-3 py-2 text-small leading-snug text-pretty text-ink no-underline hover:bg-wash aria-[current=page]:bg-tint aria-[current=page]:font-semibold aria-[current=page]:text-tint-ink aria-[current=page]:shadow-[inset_3px_0_0_var(--color-yale-blue)]"
                      >
                        {/* Pages with nothing to fill in get no status, but keep their title in line. */}
                        {status ? (
                          <StatusIcon status={status} />
                        ) : (
                          <span className="size-5 shrink-0" />
                        )}
                        <span>
                          {part.title}
                          {status && (
                            <span className="sr-only">
                              , {STATUS_TEXT[status]}
                            </span>
                          )}
                        </span>
                      </Link>
                    </li>
                  )
                })}
            </ol>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** The current page's card, focused when reached with Previous or Next. */
function PartCard({ part, children }: { part: IdpPart; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (focusOnArrival !== part.id) return
    focusOnArrival = null
    heading.current?.focus()
    heading.current?.scrollIntoView({ block: 'nearest' })
  }, [part.id])

  const headingId = `idp-${part.id}-title`
  return (
    <section aria-labelledby={headingId} className={CARD}>
      <h3
        id={headingId}
        ref={heading}
        tabIndex={-1}
        className="mb-4 text-h3 outline-none"
      >
        {part.title}
      </h3>
      {children}
    </section>
  )
}

/** Links to the pages before and after this one, across the IDPs shown. */
function Pager({ parts, index }: { parts: IdpPart[]; index: number }) {
  const prev = parts[index - 1]
  const next = parts[index + 1]

  return (
    <nav
      aria-label="Previous and next sections"
      className="mt-5 flex flex-wrap justify-between gap-3 border-t border-card-line pt-5"
    >
      {prev && (
        <Link
          href={idpPartHref(prev.id)}
          onClick={() => (focusOnArrival = prev.id)}
          className={`${GHOST_BUTTON} no-underline max-sm:w-full`}
        >
          Previous<span className="sr-only">: {prev.title}</span>
        </Link>
      )}
      {next && (
        <Link
          href={idpPartHref(next.id)}
          onClick={() => (focusOnArrival = next.id)}
          className={`${PRIMARY_BUTTON} ml-auto text-center text-balance no-underline max-sm:w-full`}
        >
          Next: {next.title}
        </Link>
      )}
    </nav>
  )
}

/** "a, b and c" */
function listOf(items: string[]) {
  return items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}

function Description({ children }: { children: ReactNode }) {
  return <p className="mb-6 max-w-[70ch] text-pretty text-ink-2">{children}</p>
}

/** The acknowledgement text and a note about signing the PDF. */
function Acknowledgement({
  text,
  when,
  children,
}: {
  text: string
  when: string
  children: ReactNode
}) {
  return (
    <>
      <p className="mb-3 max-w-[70ch] text-pretty">{text}</p>
      <p className="mb-6 text-small text-ink-2">
        The PDF has signature and date lines for you and your mentor. Sign it
        together at your {when} meeting.
      </p>
      {children}
    </>
  )
}

/** "IDP Development and Review Timeline", with one time point marked. */
function Timeline({ highlight }: { highlight: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-120 border-collapse text-small">
        <thead>
          <tr className="bg-wash text-left">
            {[
              'Time Point',
              'Key Activities / Milestones',
              'Notes / Check-ins',
            ].map((h) => (
              <th
                key={h}
                scope="col"
                className="border border-line px-3 py-2 font-semibold"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {IDP_TIMELINE.map((row) => (
            <tr
              key={row.when}
              className={row.when === highlight ? 'bg-tint' : undefined}
            >
              <th
                scope="row"
                className="border border-line px-3 py-2 text-left align-top font-semibold"
              >
                {row.when}
                {row.when === highlight && (
                  <span className="sr-only"> (this IDP)</span>
                )}
              </th>
              <td className="border border-line px-3 py-2 align-top">
                {row.activities}
              </td>
              <td className="border border-line px-3 py-2 align-top">
                {row.checkins}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** What was written for a question in the Initial IDP, to look back on. */
function InitialAnswer({
  response,
  mentorInput,
}: {
  response: string
  mentorInput: string
}) {
  const empty = !response.trim() && !mentorInput.trim()
  return (
    <div className="rounded border-l-[3px] border-line bg-wash px-4 py-3">
      <p className={SMALL_LABEL}>
        Your response and your mentor’s input from your 3-Month IDP
      </p>
      {empty ? (
        <p className="text-small text-ink-2">
          Nothing written yet.{' '}
          <Link href={idpPartHref('guidance')}>Go to your 3-Month IDP</Link>
        </p>
      ) : (
        <div className="grid gap-2 text-small whitespace-pre-line">
          {response.trim() && <p>{response.trim()}</p>}
          {mentorInput.trim() && (
            <p>
              <span className="font-semibold">Mentor: </span>
              {mentorInput.trim()}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** Annual IDP section B, item 3: up to four goals, each with three parts. */
function DevelopmentGoals({
  value,
  onChange,
}: {
  value: (key: string) => string
  onChange: (key: string, value: string) => void
}) {
  return (
    <div>
      <p className="mb-1 leading-[1.4] font-semibold text-pretty">
        {ANNUAL_DEV_GOALS.title}
      </p>
      <p className="mb-1.5 text-small text-ink-2">
        Possible focus areas for your goals:
      </p>
      <ul className="mb-5 grid list-disc gap-1 pl-5 text-small text-ink-2">
        {ANNUAL_DEV_GOALS.focusAreas.map((area) => (
          <li key={area}>{area}</li>
        ))}
      </ul>
      <div className="grid gap-5">
        {ANNUAL_DEV_GOALS.goals.map((goal) => {
          const key = annualGoalKey(goal)
          return (
            <fieldset
              key={goal}
              className="grid gap-3 rounded border border-card-line p-4"
            >
              <legend className="px-1 font-semibold">
                Goal {goal}
                {goal === '4' && (
                  <span className="font-normal text-ink-2"> (optional)</span>
                )}
              </legend>
              <TextArea
                id={`idp-annual-${key}`}
                label="Goal"
                small
                rows={2}
                value={value(key)}
                onChange={(v) => onChange(key, v)}
              />
              {ANNUAL_DEV_GOALS.parts.map((p) => {
                const partKey = annualGoalKey(goal, p.id)
                return (
                  <TextArea
                    key={p.id}
                    id={`idp-annual-${partKey}`}
                    label={p.label}
                    small
                    rows={2}
                    value={value(partKey)}
                    onChange={(v) => onChange(partKey, v)}
                  />
                )
              })}
            </fieldset>
          )
        })}
      </div>
    </div>
  )
}

function TextArea({
  id,
  label,
  hint,
  rows,
  placeholder,
  mentor = false,
  small = false,
  value,
  onChange,
}: {
  id: string
  label: string
  hint?: string
  rows: number
  placeholder?: string
  /** A box for the mentor's input, shaded like the PDF's. */
  mentor?: boolean
  /** Use the small uppercase label, for the parts of a group. */
  small?: boolean
  value: string
  onChange: (value: string) => void
}) {
  const hintId = `${id}-hint`
  return (
    <div>
      <label
        htmlFor={id}
        className={
          small
            ? SMALL_LABEL
            : `block leading-[1.4] font-semibold text-pretty ${hint ? 'mb-0.5' : 'mb-1.5'}`
        }
      >
        {label}
      </label>
      {hint && (
        <p id={hintId} className="mb-1.5 text-pretty text-ink-2 italic">
          {hint}
        </p>
      )}
      <textarea
        id={id}
        rows={rows}
        placeholder={placeholder ?? (mentor ? MENTOR_PLACEHOLDER : undefined)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_IDP_ANSWER_LENGTH}
        aria-describedby={hint ? hintId : undefined}
        className={mentor ? MENTOR_TEXTAREA : TEXTAREA}
      />
    </div>
  )
}

/**
 * The built PDF in a modal, shown in the browser's own PDF viewer so you can
 * scroll through every page before saving it.
 */
function PdfPreview({
  preview,
  onClose,
}: {
  preview: Preview
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
    // Keep the form behind the dialog from scrolling.
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    // No dialog.close() here: it fires onClose, and the dialog goes away with
    // this component anyway.
    return () => {
      document.documentElement.style.overflow = overflow
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="idp-preview-title"
      // Esc closes the dialog; keep React's state in step with it.
      onClose={onClose}
      // A click on the backdrop lands on the dialog itself.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto h-[calc(100dvh-2rem)] max-h-none w-[calc(100vw-2rem)] max-w-240 rounded bg-paper p-0 text-ink shadow-doc backdrop:bg-[rgb(0_0_0/0.5)]"
    >
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-5">
          <h2 id="idp-preview-title" className="text-h4">
            Preview your IDP
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onClose} className={GHOST_BUTTON}>
              Keep editing
            </button>
            <a
              href={preview.url}
              download={preview.fileName}
              className={PRIMARY_BUTTON}
            >
              Download PDF
            </a>
          </div>
        </div>
        <iframe
          title="IDP PDF preview"
          src={`${preview.url}#navpanes=0&view=FitH`}
          className="min-h-0 w-full flex-1 bg-wash"
        />
      </div>
    </dialog>
  )
}

function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="grid list-disc gap-1 pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

function TextInput({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={MAX_IDP_ANSWER_LENGTH}
        className={INPUT}
      />
    </div>
  )
}

/** One numbered question: its prompt, your response, and the mentor's input. */
function QuestionField({
  question,
  response,
  mentorInput,
  onResponse,
  onMentorInput,
}: {
  question: IdpQuestion
  response: string
  mentorInput: string
  onResponse: (value: string) => void
  onMentorInput: (value: string) => void
}) {
  const baseId = `idp-q-${question.id}`
  const promptId = `${baseId}-prompt`

  return (
    <li>
      <h4 className="mb-1 font-sans text-task-title font-semibold">
        {question.n}. {question.title}
      </h4>
      <p id={promptId} className="mb-1 text-pretty text-ink-2 italic">
        {question.prompt}
      </p>
      {question.from && (
        <p className="text-caption text-ink-2">
          Draws on workbook {question.from.length > 1 ? 'sections' : 'section'}{' '}
          {question.from.join(' and ')}
        </p>
      )}
      <div className="mt-3 grid gap-4">
        <div>
          <label htmlFor={`${baseId}-response`} className={SMALL_LABEL}>
            Your response
          </label>
          <textarea
            id={`${baseId}-response`}
            rows={4}
            value={response}
            onChange={(e) => onResponse(e.target.value)}
            maxLength={MAX_IDP_ANSWER_LENGTH}
            aria-describedby={promptId}
            className={TEXTAREA}
          />
        </div>
        {question.mentorInput && (
          <div>
            <label htmlFor={`${baseId}-mentor`} className={SMALL_LABEL}>
              Mentor input/changes
            </label>
            <textarea
              id={`${baseId}-mentor`}
              rows={2}
              placeholder="Add after you talk with your mentor, or leave blank for them to write on the PDF"
              value={mentorInput}
              onChange={(e) => onMentorInput(e.target.value)}
              maxLength={MAX_IDP_ANSWER_LENGTH}
              className={`${TEXTAREA} bg-wash`}
            />
          </div>
        )}
      </div>
    </li>
  )
}

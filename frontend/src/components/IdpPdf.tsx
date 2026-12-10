// The Initial IDP, the Six Month Conversation and the Annual IDP as PDFs, laid
// out like OPA's paper versions. Built in the browser with @react-pdf/renderer, which is large, so
// only the IDP builder's Download button loads this file.

import type { IdpAnswers, IdpStage } from '#/data/idp'
import {
  ANNUAL_ACKNOWLEDGEMENT,
  ANNUAL_CHECKIN_KEY,
  ANNUAL_CHECKIN_PROMPT,
  ANNUAL_DEV_GOALS,
  ANNUAL_INTRO,
  ANNUAL_MENTOR_LABEL,
  ANNUAL_SECTIONS,
  IDP_ACKNOWLEDGEMENT,
  IDP_STAGES,
  SIX_MONTH_COMMENTS_KEY,
  SIX_MONTH_COMMENTS_PROMPT,
  SIX_MONTH_INTRO,
  SIX_MONTH_QUESTIONS,
  annualGoalKey,
  annualKey,
  annualMentorKey,
  sixMonthMentorKey,
  sixMonthUpdateKey,
  IDP_ALIGNMENT,
  IDP_INTRO,
  IDP_QUESTIONS,
  IDP_SUMMARY,
  IDP_TIMELINE,
} from '#/data/idp'
import {
  Document,
  Font,
  Page,
  StyleSheet,
  Text,
  View,
  pdf,
} from '@react-pdf/renderer'
import { Children, cloneElement, isValidElement } from 'react'
import type { ComponentProps, ReactNode } from 'react'

// Wrap at spaces only. By default words get hyphenated across lines.
Font.registerHyphenationCallback((word) => [word])

// Colors from styles.css.
const YALE_BLUE = '#00356b'
const INK = '#222222'
const INK_2 = '#4a4a4a'
const LINE = '#dddddd'
const FIELD_LINE = '#978d85'
const WASH = '#f9f9f9'

// PDF built-in fonts stand in for Cardo and Source Sans 3.
// TODO: embed the site's fonts. The built-in ones only cover Western European
// letters, so names or answers in other scripts don't come out right.
const SERIF = 'Times-Roman'
const SANS = 'Helvetica'

const s = StyleSheet.create({
  page: {
    paddingTop: 54,
    paddingBottom: 60,
    paddingHorizontal: 58,
    fontFamily: SANS,
    fontSize: 10,
    lineHeight: 1.45,
    color: INK,
  },
  kicker: {
    fontWeight: 'bold',
    fontSize: 8,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: INK_2,
    marginBottom: 6,
  },
  title: {
    fontFamily: SERIF,
    fontSize: 22,
    lineHeight: 1.15,
    color: YALE_BLUE,
    marginBottom: 14,
  },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1.2,
    borderTopColor: INK,
    borderBottomWidth: 0.75,
    borderBottomColor: LINE,
    paddingVertical: 8,
    marginBottom: 20,
  },
  metaItem: { width: '50%', paddingVertical: 3, paddingRight: 12 },
  label: {
    fontWeight: 'bold',
    fontSize: 7.5,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: INK_2,
  },
  h2: {
    fontFamily: SERIF,
    fontSize: 15,
    lineHeight: 1.25,
    color: YALE_BLUE,
    marginTop: 18,
    marginBottom: 6,
  },
  h3: {
    fontWeight: 'bold',
    fontSize: 10.5,
    marginBottom: 2,
  },
  p: { marginBottom: 6 },
  muted: { color: INK_2 },
  italic: { fontStyle: 'italic', color: INK_2 },
  bullet: { flexDirection: 'row', marginBottom: 2 },
  bulletDot: { width: 10 },
  bulletText: { flex: 1 },
  columns: { flexDirection: 'row', gap: 16, marginBottom: 6 },
  column: { flex: 1 },
  table: {
    borderWidth: 0.75,
    borderColor: LINE,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    borderTopWidth: 0.75,
    borderTopColor: LINE,
  },
  headRow: { flexDirection: 'row', backgroundColor: WASH },
  cell: { padding: 5, borderLeftWidth: 0.75, borderLeftColor: LINE },
  firstCell: { padding: 5 },
  question: { marginTop: 12 },
  answerLabel: {
    fontWeight: 'bold',
    fontSize: 8.5,
    color: INK_2,
    marginTop: 6,
    marginBottom: 2,
  },
  box: {
    borderWidth: 0.75,
    borderColor: FIELD_LINE,
    borderRadius: 2,
    paddingVertical: 5,
    paddingHorizontal: 7,
    minHeight: 40,
  },
  mentorBox: { borderColor: LINE, backgroundColor: WASH },
  signatures: { marginTop: 14, gap: 18 },
  signatureLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  rule: {
    borderBottomWidth: 0.75,
    borderBottomColor: INK,
    height: 16,
  },
  footer: {
    // 28pt above the bottom of a Letter page (792pt tall), its 8pt line
    // included. Placed with top, not bottom: react-pdf 4.9 crashes building
    // documents of about 12 pages or more when a fixed footer with page
    // numbers is placed with bottom.
    position: 'absolute',
    top: 792 - 28 - 12,
    left: 58,
    right: 58,
    flexDirection: 'row',
    justifyContent: 'space-between',
    fontSize: 8,
    color: INK_2,
  },
})

function Bullets({ items }: { items: string[] }) {
  return (
    <View style={s.p}>
      {items.map((item) => (
        <View key={item} style={s.bullet}>
          <Text style={s.bulletDot}>•</Text>
          <Text style={s.bulletText}>{item}</Text>
        </View>
      ))}
    </View>
  )
}

/** A bordered answer box. Empty boxes are left blank to fill in by hand. */
function AnswerBox({
  text,
  mentor = false,
  minHeight,
}: {
  text: string
  mentor?: boolean
  minHeight?: number
}) {
  return (
    <View
      style={[s.box, mentor ? s.mentorBox : {}, minHeight ? { minHeight } : {}]}
    >
      <Text>{text.trim()}</Text>
    </View>
  )
}

/** Keeps a heading on the same page as the start of what follows it. */
function Heading({ children }: { children: ReactNode }) {
  return (
    <Text style={s.h2} minPresenceAhead={60}>
      {children}
    </Text>
  )
}

// Answers longer than this, or with more lines, might not fit on one page.
const LONG_ANSWER = 1500
const LONG_ANSWER_LINES = 25

/**
 * A question or label with its answer box. A short answer is kept whole on one
 * page. A long one has to be free to run onto the next pages, so only its
 * heading is held with the start of the answer.
 */
function Block({
  text,
  mentor = false,
  style,
  children,
}: {
  text: string
  mentor?: boolean
  style?: ComponentProps<typeof View>['style']
  children: ReactNode
}) {
  const long =
    text.trim().length > LONG_ANSWER ||
    text.trim().split('\n').length > LONG_ANSWER_LINES
  return (
    <View wrap={long} style={style}>
      {Children.map(children, (child) =>
        long && isValidElement<{ minPresenceAhead?: number }>(child)
          ? cloneElement(child, { minPresenceAhead: 60 })
          : child,
      )}
      <AnswerBox text={text} mentor={mentor} />
    </View>
  )
}

/** "IDP Development and Review Timeline". */
function Timeline() {
  return (
    <>
      <Heading>IDP Development and Review Timeline</Heading>
      <Text style={s.p}>
        The IDP should be used as a reference during regular check-ins on
        progress and development. The key milestones and timepoints are as
        below:
      </Text>
      <View style={s.table}>
        <View style={s.headRow}>
          <Text style={[s.firstCell, s.label, { width: '20%' }]}>
            Time Point
          </Text>
          <Text style={[s.cell, s.label, { width: '45%' }]}>
            Key Activities / Milestones
          </Text>
          <Text style={[s.cell, s.label, { width: '35%' }]}>
            Notes / Check-ins
          </Text>
        </View>
        {IDP_TIMELINE.map((row) => (
          <View key={row.when} style={s.row} wrap={false}>
            <Text style={[s.firstCell, { width: '20%', fontWeight: 'bold' }]}>
              {row.when}
            </Text>
            <Text style={[s.cell, { width: '45%' }]}>{row.activities}</Text>
            <Text style={[s.cell, { width: '35%' }]}>{row.checkins}</Text>
          </View>
        ))}
      </View>
    </>
  )
}

/** A question, an optional prompt, and the box with its answer. */
function Field({
  title,
  prompt,
  label,
  text,
  mentor = false,
}: {
  title?: string
  prompt?: string
  label?: string
  text: string
  mentor?: boolean
}) {
  return (
    <Block text={text} mentor={mentor} style={title ? s.question : {}}>
      {title && <Text style={s.h3}>{title}</Text>}
      {prompt && <Text style={s.italic}>{prompt}</Text>}
      {label && <Text style={s.answerLabel}>{label}</Text>}
    </Block>
  )
}

function InitialBody({ answers }: { answers: IdpAnswers }) {
  return (
    <>
      <Text style={[s.h2, { marginTop: 0 }]}>Purpose and Scope</Text>
      <Text style={s.p}>{IDP_INTRO.purpose}</Text>
      <View style={s.columns}>
        <View style={s.column}>
          <Text style={s.h3}>What this IDP is not</Text>
          <Bullets items={IDP_INTRO.isNot} />
        </View>
        <View style={s.column}>
          <Text style={s.h3}>What this IDP is</Text>
          <Bullets items={IDP_INTRO.is} />
        </View>
      </View>

      <Timeline />
      <Text style={[s.p, { fontWeight: 'bold' }]}>{IDP_INTRO.deadline}</Text>

      <Heading>Guidance for the Postdoc</Heading>
      <Text style={s.p}>{IDP_INTRO.guidance}</Text>
      {IDP_QUESTIONS.map((q) => (
        <View key={q.id} style={s.question}>
          {/* Title, prompt and the response box stay together */}
          <Block text={answers.responses[q.id] ?? ''}>
            <Text style={s.h3}>
              {q.n}. {q.title}
            </Text>
            <Text style={s.italic}>{q.prompt}</Text>
            <Text style={s.answerLabel}>Your response:</Text>
          </Block>
          {q.mentorInput && (
            <Block text={answers.mentorInput[q.id] ?? ''} mentor>
              <Text style={s.answerLabel}>Mentor input/changes:</Text>
            </Block>
          )}
        </View>
      ))}

      <Heading>Aligning Expectations with Your Mentor</Heading>
      <Text style={s.p}>
        If you did not get an opportunity to discuss the areas below in your
        first few weeks of your postdoc training, take the opportunity to do so
        now. If you have already discussed any/all of these areas, take a few
        minutes to revisit and make any changes as needed.
      </Text>
      <View style={s.table}>
        <View style={s.headRow}>
          <Text style={[s.firstCell, s.label, { width: '42%' }]}>Question</Text>
          <Text style={[s.cell, s.label, { width: '58%' }]}>
            Notes from Discussion
          </Text>
        </View>
        {IDP_ALIGNMENT.map((row) => {
          const notes = (answers.alignment[row.id] ?? '').trim()
          return (
            // Short rows stay whole. Long notes have to be free to wrap.
            <View
              key={row.id}
              style={[s.row, { minHeight: 34 }]}
              wrap={notes.length > 500}
            >
              <Text style={[s.firstCell, { width: '42%' }]}>
                {row.question}
              </Text>
              <Text style={[s.cell, { width: '58%' }]}>{notes}</Text>
            </View>
          )
        })}
      </View>

      <Heading>Summary & Mutual Expectations</Heading>
      <Text style={s.p}>{IDP_SUMMARY.intro}</Text>
      <Bullets items={IDP_SUMMARY.schedule} />
      <Text style={s.h3}>Individual and Mutual Commitments</Text>
      <Bullets items={IDP_SUMMARY.commitments} />
      <Block text={answers.summaryNotes}>
        <Text style={s.answerLabel}>Additional notes:</Text>
      </Block>
    </>
  )
}

function SixMonthBody({ answers }: { answers: IdpAnswers }) {
  return (
    <>
      <Timeline />
      <Heading>6-Month IDP Guidance</Heading>
      <Text style={s.p}>{SIX_MONTH_INTRO.lede}</Text>
      <Bullets items={SIX_MONTH_INTRO.steps} />
      <Heading>Guidance for the Postdoc</Heading>
      <Text style={s.p}>{IDP_INTRO.guidance}</Text>
      {SIX_MONTH_QUESTIONS.map((q, i) => {
        const initial = IDP_QUESTIONS.find((iq) => iq.id === q.id)!
        const earlier = [
          (answers.responses[q.id] ?? '').trim(),
          (answers.mentorInput[q.id] ?? '').trim() &&
            `Mentor: ${(answers.mentorInput[q.id] ?? '').trim()}`,
        ]
          .filter(Boolean)
          .join('\n\n')
        return (
          <View key={q.id} style={s.question}>
            <Block text={earlier} mentor>
              <Text style={s.h3}>
                {i + 1}. {initial.title}
              </Text>
              <Text style={s.italic}>{initial.prompt}</Text>
              <Text style={s.answerLabel}>
                Your response and your mentor’s input from your 3-Month IDP:
              </Text>
            </Block>
            <Field
              label={q.update}
              text={answers.sixMonth[sixMonthUpdateKey(q.id)] ?? ''}
            />
            <Field
              label={q.mentor}
              text={answers.sixMonth[sixMonthMentorKey(q.id)] ?? ''}
              mentor
            />
          </View>
        )
      })}
      <Field
        title={`${SIX_MONTH_QUESTIONS.length + 1}. Additional comments`}
        prompt={SIX_MONTH_COMMENTS_PROMPT}
        text={answers.sixMonth[SIX_MONTH_COMMENTS_KEY] ?? ''}
      />
    </>
  )
}

function AnnualBody({ answers }: { answers: IdpAnswers }) {
  const value = (key: string) => answers.annual[key] ?? ''
  return (
    <>
      <Text style={[s.h2, { marginTop: 0 }]}>Purpose and Scope</Text>
      <Text style={s.p}>{ANNUAL_INTRO.purpose}</Text>
      <View style={s.columns}>
        <View style={s.column}>
          <Text style={s.h3}>What this IDP is not</Text>
          <Bullets items={IDP_INTRO.isNot} />
        </View>
        <View style={s.column}>
          <Text style={s.h3}>What this IDP is</Text>
          <Bullets items={IDP_INTRO.is} />
        </View>
      </View>
      <Text style={s.p}>
        <Text style={{ fontWeight: 'bold' }}>Estimated time: </Text>
        {ANNUAL_INTRO.estimatedTime}
      </Text>
      <Heading>Institutional Expectations for IDP Use and Review Cycle</Heading>
      <Text style={s.p}>{ANNUAL_INTRO.expectations}</Text>
      <Timeline />
      <Text style={s.p}>{ANNUAL_INTRO.cycle}</Text>

      {ANNUAL_SECTIONS.map((section) => (
        <View key={section.id}>
          <Heading>{section.title}</Heading>
          <Text style={s.p}>{section.intro}</Text>
          {section.items.map((item, i) => (
            <Field
              key={item.id}
              title={`${i + 1}. ${item.title}`}
              prompt={item.prompt}
              text={value(annualKey(section.id, item.id))}
            />
          ))}
          {section.id === 'b' && (
            <View style={s.question}>
              <View wrap={false}>
                <Text style={s.h3}>
                  {section.items.length + 1}. {ANNUAL_DEV_GOALS.title}. Possible
                  focus areas for your goals:
                </Text>
                <Bullets items={ANNUAL_DEV_GOALS.focusAreas} />
              </View>
              {ANNUAL_DEV_GOALS.goals
                // Goal 4 is optional: leave it off when it's blank.
                .filter(
                  (goal) =>
                    goal !== '4' ||
                    [
                      undefined,
                      ...ANNUAL_DEV_GOALS.parts.map((p) => p.id),
                    ].some((part) => value(annualGoalKey(goal, part)).trim()),
                )
                .map((goal) => (
                  <View key={goal} style={s.question}>
                    <Field
                      label={`Goal ${goal}:`}
                      text={value(annualGoalKey(goal))}
                    />
                    {ANNUAL_DEV_GOALS.parts.map((part) => (
                      <Field
                        key={part.id}
                        label={`${part.label}:`}
                        text={value(annualGoalKey(goal, part.id))}
                      />
                    ))}
                  </View>
                ))}
            </View>
          )}
          <View style={s.question}>
            <Field
              label={`${ANNUAL_MENTOR_LABEL}:`}
              text={value(annualMentorKey(section.id))}
              mentor
            />
          </View>
        </View>
      ))}

      <Heading>To be completed together</Heading>
      <Field label={ANNUAL_CHECKIN_PROMPT} text={value(ANNUAL_CHECKIN_KEY)} />
      <View style={s.question}>
        <Text style={s.h3}>Individual and Mutual Commitments</Text>
        <Bullets items={IDP_SUMMARY.commitments} />
      </View>
    </>
  )
}

const ACKNOWLEDGEMENTS: Record<IdpStage, string | null> = {
  initial: IDP_ACKNOWLEDGEMENT,
  // The Six Month Conversation has no signatures.
  'six-month': null,
  annual: ANNUAL_ACKNOWLEDGEMENT,
}

export function IdpDocument({
  stage,
  answers,
  exportedOn,
}: {
  stage: IdpStage
  answers: IdpAnswers
  /** e.g. "Nov 16, 2026" */
  exportedOn: string
}) {
  const name = answers.postdocName.trim()
  const { documentTitle, shortTitle } = IDP_STAGES.find(
    (st) => st.id === stage,
  )!
  const acknowledgement = ACKNOWLEDGEMENTS[stage]

  return (
    <Document
      title={`${shortTitle}${name ? ` – ${name}` : ''}`}
      author={name || undefined}
      subject={documentTitle}
      creator="Yale Postdoc Onboarding"
    >
      <Page size="LETTER" style={s.page}>
        <Text style={s.kicker}>
          Yale University · Office of Postdoctoral Affairs
        </Text>
        <Text style={s.title}>{documentTitle}</Text>

        <View style={s.meta}>
          {[
            ['Postdoctoral Associate/Fellow', name],
            ['Faculty/Research Mentor', answers.mentorName.trim()],
            ['Department', answers.department.trim()],
            ['Date', exportedOn],
          ].map(([label, value]) => (
            <View key={label} style={s.metaItem}>
              <Text style={s.label}>{label}</Text>
              <Text>{value || ' '}</Text>
            </View>
          ))}
        </View>

        {stage === 'initial' && <InitialBody answers={answers} />}
        {stage === 'six-month' && <SixMonthBody answers={answers} />}
        {stage === 'annual' && <AnnualBody answers={answers} />}

        {acknowledgement && (
          <View wrap={false}>
            <Heading>Acknowledgement</Heading>
            <Text style={s.p}>{acknowledgement}</Text>
            <View style={s.signatures}>
              {[
                ['Postdoctoral Associate/Fellow', name],
                ['Faculty/Research Mentor', answers.mentorName.trim()],
              ].map(([role, person]) => (
                <View key={role}>
                  <Text>
                    <Text style={{ fontWeight: 'bold' }}>{role} (Name): </Text>
                    {person}
                  </Text>
                  <View style={s.signatureLine}>
                    <Text style={s.muted}>Signature:</Text>
                    <View style={[s.rule, { flex: 3 }]} />
                    <Text style={s.muted}>Date:</Text>
                    <View style={[s.rule, { flex: 1.2 }]} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={s.footer} fixed>
          <Text>
            {shortTitle}
            {name ? ` · ${name}` : ''}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  )
}

/** Builds one of the IDPs as a PDF file the page can preview or save. */
export async function buildIdpPdf(
  stage: IdpStage,
  answers: IdpAnswers,
  exportedOn: string,
) {
  return pdf(
    <IdpDocument stage={stage} answers={answers} exportedOn={exportedOn} />,
  ).toBlob()
}

/** The file name to save the IDP under, e.g. "Annual IDP - Jane Doe.pdf". */
export function idpPdfFileName(stage: IdpStage, answers: IdpAnswers) {
  const { shortTitle } = IDP_STAGES.find((st) => st.id === stage)!
  const name = answers.postdocName.trim()
  return `${shortTitle}${name ? ` - ${name}` : ''}.pdf`
}

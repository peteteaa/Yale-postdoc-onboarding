// The My first-year plan page, from the "plan" screen in slop/mockups.html:
// orientation, the 12-week plan from workbook 4.3 ("Initial Steps: Your To-Do
// List and Prioritizing"), and the checkpoints from the Initial IDP
// worksheet's "IDP Development and Review Timeline". Counted from the start
// date, like the mockup and the Home page.

import { idpHref } from '#/lib/anchors'

/** Where a step's work happens: a workbook section or the IDP builder. */
export type PlanLink =
  | { label: string; href: string }
  /**
   * A workbook section or part by its number. The page turns it into a link
   * on the server (planWorkbookHrefs), so the browser doesn't need the
   * workbook's content to know which section page it's on.
   */
  | { label: string; workbookRef: string }

export type PlanWeek = {
  /** 1 to 12 */
  week: number
  title: string
  /** The workbook's suggested time. */
  time: string
  links: PlanLink[]
}

/** A stage on the timeline: a month of weekly steps, or a dated checkpoint. */
export type PlanStage =
  | {
      kind: 'weeks'
      id: string
      title: string
      weeks: PlanWeek[]
      /** Show the checklist count and the month's advice under the title. */
      note?: string
    }
  | {
      kind: 'checkpoint'
      id: string
      title: string
      /** "Week 0", "3 months" */
      when: string
      /** Months after the start date. */
      months: number
      items: string[]
    }

/** A workbook section or part, by its number, e.g. wb('3.5.1'). */
const wb = (ref: string): PlanLink => ({
  label: `Workbook ${ref}`,
  workbookRef: ref,
})
/** IDP builder questions, starting at question `first`. */
const idp = (label: string, first?: number): PlanLink => ({
  label,
  href: idpHref(first),
})

export const PLAN_STAGES: PlanStage[] = [
  {
    kind: 'checkpoint',
    id: 'orientation',
    title: 'Orientation',
    when: 'Week 0',
    months: 0,
    items: [
      'Complete the orientation survey',
      'Start the reflection exercises in workbook section 1',
      'Attend the IDP introduction session',
    ],
  },
  {
    kind: 'weeks',
    id: 'month-1',
    title: 'Month 1: settle in and explore',
    note: 'Block off an hour a week to explore resources. Along the way, align expectations with your mentor and take notes in the workbook 3.2 table.',
    weeks: [
      {
        week: 1,
        title: 'Wellness: plan what you want to explore',
        time: '1 hour',
        links: [wb('2.2')],
      },
      {
        week: 2,
        title: 'Community: pick groups and events to try',
        time: '1 hour',
        links: [wb('4.2')],
      },
      {
        week: 3,
        title: 'Skills: choose skills and resources to explore',
        time: '1 hour',
        links: [wb('3.5.1')],
      },
      {
        week: 4,
        title: 'Career: choose actions for your career stage',
        time: '1 hour',
        links: [wb('1.4.3')],
      },
    ],
  },
  {
    // The IDP timeline's "1 Month" row, missing from the mockup
    kind: 'checkpoint',
    id: 'one-month',
    title: 'Self-reflection and initial goals',
    when: '1 month',
    months: 1,
    items: [
      'Complete your self-reflection',
      'Draft your initial goals',
      'Identify your training needs',
      'Optional: ask your mentor or a peer for feedback',
    ],
  },
  {
    kind: 'weeks',
    id: 'month-2',
    title: 'Month 2: choose priorities and start engaging',
    weeks: [
      {
        week: 5,
        title: 'Add detail to your role and goals',
        time: '30–60 min',
        links: [wb('1.3.1'), wb('1.3.2')],
      },
      {
        week: 6,
        title: 'Boundaries, time management, and a wellness check-in',
        time: '30–60 min',
        links: [wb('2.1')],
      },
      {
        // The mockup links Events & programs, which isn't built yet
        week: 7,
        title: 'Community check-in and an event',
        time: '30 min',
        links: [wb('4.2')],
      },
      {
        week: 8,
        title: 'Review your skills and career priorities',
        time: '60–90 min',
        links: [wb('3.5'), wb('3.5.1')],
      },
    ],
  },
  {
    kind: 'weeks',
    id: 'month-3',
    title: 'Month 3: prepare your Initial IDP',
    weeks: [
      {
        week: 9,
        title: 'Schedule your Initial IDP meeting',
        time: '30–60 min',
        links: [idp('IDP sections 1–3', 1)],
      },
      {
        week: 10,
        title: 'Fill in IDP sections 4–8',
        time: '60–90 min',
        links: [idp('IDP sections 4–8', 4)],
      },
      {
        week: 11,
        title: 'Your mentoring needs and mentoring team',
        time: '30–60 min',
        links: [wb('3.3'), wb('3.6')],
      },
      {
        week: 12,
        title: 'Finalize and share your IDP',
        time: '60–90 min',
        links: [idp('IDP builder')],
      },
    ],
  },
  {
    kind: 'checkpoint',
    id: 'idp-meeting',
    title: 'Initial IDP meeting',
    when: '3 months',
    months: 3,
    items: [
      'Share your completed Initial IDP with your mentor',
      'Align expectations and roles, and identify resources',
      'Sign the IDP and set recurring check-ins',
    ],
  },
  {
    kind: 'checkpoint',
    id: 'six-months',
    title: 'Six-month review',
    when: '6 months',
    months: 6,
    items: [
      'Review progress with your mentor',
      'Draft figures or manuscripts, if applicable',
      'Complete initial training',
      'Adjust goals and milestones',
    ],
  },
  {
    // The workbook's IDP timeline ends here. The mockup's "One year" stage
    // isn't in the workbook, so it's left out.
    kind: 'checkpoint',
    id: 'nine-months',
    title: 'Nine-month review',
    when: '9 months',
    months: 9,
    items: [
      'Review achievements',
      'Submit manuscripts or grants, if applicable',
      'Assess your mentoring needs',
      'Update your IDP for next year',
    ],
  },
]

/** Every workbook number the plan links to. */
export const PLAN_WORKBOOK_REFS = [
  ...new Set(
    PLAN_STAGES.flatMap((stage) =>
      stage.kind === 'weeks' ? stage.weeks.flatMap((w) => w.links) : [],
    ).flatMap((link) => ('workbookRef' in link ? [link.workbookRef] : [])),
  ),
]

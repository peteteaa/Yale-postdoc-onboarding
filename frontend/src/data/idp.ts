// The three Individual Development Plans (IDPs) a postdoc fills in during
// their first year: the Initial IDP worksheet from the end of the OPA
// orientation workbook (3 months), the Six Month Conversation, and the Annual
// IDP. Wording and order follow OPA's documents, so the web page and the
// exported PDFs read like the paper versions.

/** One of the worksheet's numbered questions ("sections 1–8" in workbook 4.3). */
export type IdpQuestion = {
  id: string
  /** 1–8. The worksheet's bullets aren't numbered, but workbook 4.3 refers to them by number. */
  n: number
  title: string
  prompt: string
  /** Workbook sections to draw the answer from, e.g. "1.3.2". */
  from?: string[]
  /** Whether the worksheet has a "Mentor input/changes" box for it. */
  mentorInput: boolean
}

export const IDP_QUESTIONS: IdpQuestion[] = [
  {
    id: 'goals',
    n: 1,
    title: 'Goals for your postdoc',
    prompt:
      'e.g., independent project, pedagogical approach, research question, manuscript, etc.',
    from: ['1.3.2'],
    mentorInput: true,
  },
  {
    id: 'experiences',
    n: 2,
    title: 'Relevant experiences and skills',
    prompt:
      'Which past academic or professional experiences have led you to these goals?',
    from: ['1.1'],
    mentorInput: true,
  },
  {
    id: 'tasks',
    n: 3,
    title: 'Tasks, responsibilities, and projects',
    prompt:
      'What are the main tasks or projects you expect to work on in your postdoc role?',
    from: ['1.3.1'],
    mentorInput: true,
  },
  {
    id: 'skills',
    n: 4,
    title: 'Skills development',
    prompt:
      'Which skills do you need to acquire or strengthen to meet your postdoc goals?',
    from: ['3.6', '3.6.1'],
    mentorInput: true,
  },
  {
    id: 'milestones',
    n: 5,
    title: 'Milestones and progress',
    prompt:
      'Identify concrete checkpoints (e.g., data generated, manuscripts submitted, figures drafted).',
    mentorInput: true,
  },
  {
    id: 'future-career',
    n: 6,
    title: 'Future career considerations',
    prompt:
      'Which professional contexts or roles are you considering after your postdoc?',
    from: ['1.4.1', '1.4.2'],
    mentorInput: true,
  },
  {
    id: 'career-prep',
    n: 7,
    title: 'Career preparation',
    prompt:
      'Discuss with your mentor about which experiences or skills will help you explore career options or become competitive for your next role.',
    from: ['1.4.3'],
    mentorInput: true,
  },
  {
    id: 'comments',
    n: 8,
    title: 'Additional comments',
    prompt:
      'Share any other relevant points, personal commitments, outreach or professional activities.',
    mentorInput: false,
  },
]

/** "Aligning Expectations with Your Mentor". Close to workbook 3.2, plus the question about tracking progress. */
export const IDP_ALIGNMENT: { id: string; question: string }[] = [
  {
    id: 'meetings',
    question:
      'How often do you expect to meet, and in what format (in person, Zoom, etc.)?',
  },
  {
    id: 'preparation',
    question:
      'What should be prepared for check-in meetings (work products, questions, agenda, etc.)?',
  },
  {
    id: 'tracking',
    question:
      'How will work, progress, and professional development be tracked?',
  },
  {
    id: 'communication',
    question:
      'Preferred communication methods and contexts (email, Slack, in-person, etc.)',
  },
  {
    id: 'presence',
    question:
      'Expectations for presence in office/department/online and workload patterns',
  },
  {
    id: 'feedback',
    question:
      'Feedback schedule: when and how will mentor give feedback? How will postdoc provide feedback?',
  },
  {
    id: 'decisions',
    question:
      'How are project decisions, manuscripts, and collaborations managed?',
  },
  {
    id: 'conferences',
    question: 'Conference participation expectations (number, contributions)',
  },
  { id: 'time-off', question: 'Time-off policies and request procedures' },
  {
    id: 'authorship',
    question: 'Authorship or contribution norms (if applicable)',
  },
]

export const IDP_INTRO = {
  purpose:
    'Postdoctoral training at Yale University is designed to support rigorous academic and/or research training while preparing you for long-term career success. Evidence from the National Institutes of Health (NIH) and National Postdoctoral Association (NPA) shows that early, structured conversations about expectations, mentorship, and development reduce conflict, improve productivity, and support well-being. This optional Initial IDP is designed to assist you in guiding these conversations and aligning expectations early on in your postdoc role.',
  is: [
    'A structured reflection on progress and challenges',
    'A planning tool to refine goals and priorities',
    'A shared document to support communication and mentoring',
  ],
  isNot: [
    'A performance evaluation',
    'Tied to funding or employment decisions',
    'A binding contract',
  ],
  guidance:
    'Using your orientation workbook, summarize the information prompted below and share it with your faculty mentor. Incorporate their input before finalizing and signing this document.',
  deadline:
    'Complete this Initial IDP Worksheet within the first three months of appointment.',
}

/** "IDP Development and Review Timeline". */
export const IDP_TIMELINE: {
  when: string
  activities: string
  checkins: string
}[] = [
  {
    when: 'Orientation (Week 0)',
    activities:
      'Complete initial survey; begin reflective exercises; attend IDP introduction session',
    checkins: 'Discuss IDP process and resources with OPA/mentor',
  },
  {
    when: '1 Month',
    activities:
      'Complete self-reflection; draft initial goals; identify training needs',
    checkins: 'Optional feedback from mentor or peer',
  },
  {
    when: '3 Months',
    activities:
      'Share completed Initial IDP; align expectations and roles; identify resources',
    checkins: 'Sign IDP; set recurring check-ins',
  },
  {
    when: '6 Months',
    activities:
      'Review progress; draft figures/manuscripts if applicable; complete initial training',
    checkins: 'Adjust goals and milestones',
  },
  {
    when: '9 Months',
    activities:
      'Review achievements; submit manuscripts/grants if applicable; assess mentoring needs',
    checkins: 'Update IDP for the next year',
  },
]

/** "Summary & Mutual Expectations". */
export const IDP_SUMMARY = {
  intro: 'This section establishes shared understanding and accountability:',
  schedule: [
    'Postdoc: Schedule regular reflection on goals and progress.',
    'Both: Schedule regular discussions to review progress and adjust plans as needed.',
  ],
  commitments: [
    'Postdoc: active engagement, open communication, professional development',
    'Mentor: guidance, constructive feedback, advocacy, support',
    'Mutual: ongoing assessment of progress, resources, and work environment',
  ],
}

export const IDP_ACKNOWLEDGEMENT =
  'We acknowledge that we have discussed the goals and expectations outlined in this Initial IDP Worksheet and agree that it reflects the framework for postdoctoral training at Yale University.'

/** "Six Month Conversation Guidance": the steps before the questions. */
export const SIX_MONTH_INTRO = {
  lede: 'After six months in your postdoc role, take time to assess your progress, areas for growth and refine your goals and steps towards those goals.',
  steps: [
    'First, review your responses to the 3-Month IDP prompts.',
    'Then reflect on the progress towards your goals, any changes in priorities or goals and update your responses below.',
    'Finally, get input from your faculty mentor.',
  ],
}

/**
 * One of the Six Month Conversation's questions. Each one revisits the Initial
 * IDP question with the same id, so its earlier answer can be shown with it.
 */
export type SixMonthQuestion = {
  /** The IDP_QUESTIONS id it revisits. */
  id: string
  /** What to write at the six-month point. */
  update: string
  /** The label of the mentor's box. */
  mentor: string
}

export const SIX_MONTH_QUESTIONS: SixMonthQuestion[] = [
  {
    id: 'goals',
    update:
      'Articulate updates on your progress at this six-month point and add any changes in priorities, your goals and your steps towards your goals here:',
    mentor: 'Mentor input/changes on this six-month point update:',
  },
  {
    id: 'tasks',
    update:
      'Articulate updates on your project(s), tasks and responsibilities at this six-month point and add any changes in priorities, your goals and your steps towards your goals here:',
    mentor: 'Mentor input/changes on this six-month point update:',
  },
  {
    id: 'skills',
    update:
      'Articulate updates on your growth and add any changes in priorities or new/different skills areas you wish to work on here:',
    mentor: 'Mentor input/changes on this six-month point update:',
  },
  {
    id: 'milestones',
    update:
      'Articulate updates on your milestones and progress and add any changes in priorities/timeline and any new or changed milestones here:',
    mentor: 'Mentor input/changes on this six-month point update:',
  },
  {
    id: 'future-career',
    update:
      'Articulate updates on career paths you’ve explored and any career paths you want to explore further here:',
    mentor:
      'Mentor input/changes on this six-month point update and/or any suggested contacts to put postdoc in touch with for career exploration or informational interview purposes:',
  },
  {
    id: 'career-prep',
    update:
      'Articulate what you’ve learned about the experiences and skills you need here:',
    mentor: 'Mentor input/changes on this six-month point update:',
  },
]

export const SIX_MONTH_COMMENTS_PROMPT =
  'Share any other relevant points, personal commitments, outreach or professional activities:'

/** The Annual IDP's opening page. */
export const ANNUAL_INTRO = {
  purpose:
    'The Annual IDP supports continued progress in research, professional development, and career preparation. Unlike the Initial IDP, which focuses onboarding and role clarification, the Annual IDP emphasizes reflection on progress, reassessment of priorities, and refinement of goals for the coming year.',
  estimatedTime:
    '~60 minutes for postdoc to complete their portion, ~60 minutes for postdoc and faculty mentor to review and discuss together and record input. Bullet points are sufficient.',
  expectations:
    'To promote consistency, accountability, and meaningful engagement, Yale University recommends the following structured schedule for IDP development and review between postdoctoral associates/fellows and their primary faculty mentors.',
  cycle:
    'The IDP is an ongoing, annual cycle each year of the postdoc role with the IDP as a living document, updated as roles, goals and circumstances evolve.',
}

/** One question the postdoc answers in a section of the Annual IDP. */
export type AnnualItem = { id: string; title: string; prompt?: string }

/** Section A–D of the Annual IDP. Each ends with a box for the mentor's input. */
export type AnnualSection = {
  id: string
  letter: string
  title: string
  intro: string
  items: AnnualItem[]
}

export const ANNUAL_SECTIONS: AnnualSection[] = [
  {
    id: 'a',
    letter: 'A',
    title: 'Reflect on Postdoc Role & Progress',
    intro:
      'This section reviews the past year and sets priorities for the next 12 months and items 1-4 are to be completed by the postdoc before meeting with their faculty mentor.',
    items: [
      {
        id: 'accomplishments',
        title:
          'Major accomplishments and changes in role or focus over past year',
        prompt:
          'Describe accomplishments (key results, methods learned, manuscripts, presentations, teaching, collaborations) and how your responsibilities, research questions, teaching, or project scope have evolved over the past year.',
      },
      {
        id: 'initial-review',
        title:
          'Review your 3-Month IDP and consider your progress on your identified goals',
        prompt: 'What was achieved, what changed, and why.',
      },
      {
        id: 'goals',
        title: 'Goals for the next 12 months',
        prompt:
          'Concrete, realistic milestones (e.g., datasets, analyses, drafts, course preparation, techniques, collaborations).',
      },
      {
        id: 'needs',
        title: 'What’s needed to make progress towards your goals',
        prompt:
          'Resources, approvals, training, or mentoring required to meet these goals',
      },
    ],
  },
  {
    id: 'b',
    letter: 'B',
    title: 'Career Development & Exploration',
    intro:
      'Annual reflection allows career goals to evolve. Items 1-3 are to be completed by the postdoc before meeting with their faculty mentor.',
    items: [
      {
        id: 'direction',
        title: 'Current career direction',
        prompt:
          'Articulate potential career paths under consideration and level clarity on how to pursue paths.',
      },
      {
        id: 'activities',
        title: 'Progress on last year’s development activities',
        prompt:
          'List out workshops, courses, teaching, mentoring, informational interviews, etc.',
      },
    ],
  },
  {
    id: 'c',
    letter: 'C',
    title: 'Well-Being, Work Structure & Sustainability',
    intro:
      'Annual IDPs should explicitly address sustainability. Items 1-3 are to be completed by the postdoc before meeting with their faculty mentor.',
    items: [
      {
        id: 'hours',
        title: 'Work hours and flexibility',
        prompt:
          'What has been typical; what adjustments may improve productivity or well-being. Please keep in mind your available PTO and whether you have been using this.',
      },
      {
        id: 'stress',
        title: 'Anticipated stress points',
        prompt:
          'Experiments, deadlines, fellowships, visas, caregiving, and relocation.',
      },
      {
        id: 'support',
        title: 'Support resources needed',
        prompt:
          'What kinds of institutional or community resources might help? Are you aware of the available resources or need help from your mentor or the Office for Postdoc Affairs?',
      },
    ],
  },
  {
    id: 'd',
    letter: 'D',
    title: 'Mentorship & Communication Review',
    intro:
      'Use this section to reflect on and adjust mentoring structures. Items 1-4 are to be completed by the postdoc before meeting with their faculty mentor.',
    items: [
      {
        id: 'meetings',
        title:
          'What is your current meeting frequency with your mentor and format',
        prompt: 'What is working well; what may need adjustment.',
      },
      {
        id: 'feedback',
        title: 'Feedback quality and preferences',
        prompt: 'Timeliness, clarity, format; preferences for the coming year.',
      },
      {
        id: 'decisions',
        title: 'Decision-making norms',
        prompt:
          'Are current processes for direction, authorship, and collaboration effective?',
      },
      {
        id: 'mentors',
        title: 'List your additional mentors; note additions or changes.',
      },
    ],
  },
]

/** Section B, item 3: the professional development goals. */
export const ANNUAL_DEV_GOALS = {
  title:
    'Set 3-4 professional development goals and identify action steps, timelines and support or resources needed',
  focusAreas: [
    'Skills development (research, teaching, leadership, management, communication)',
    'Career exploration (networking, OCS consultations, workshops)',
    'Professional milestones (publications, independence, mentoring experience)',
    'Building or refining your mentoring team',
  ],
  goals: ['1', '2', '3', '4'],
  /** Asked for each goal. */
  parts: [
    { id: 'actions', label: 'Action step(s)' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'support', label: 'Support or resources needed' },
  ],
}

export const ANNUAL_MENTOR_LABEL =
  'In your meeting, input mentor comments and changes to the above section here'

export const ANNUAL_CHECKIN_PROMPT =
  'When will you meet to check in on the above goals? Plan a time within 4-6 weeks of renewal:'

export const ANNUAL_ACKNOWLEDGEMENT =
  'We acknowledge that we have discussed the goals, progress, and expectations reflected in this Annual IDP and agree on the plan for the upcoming year.'

// Keys inside IdpAnswers.annual. Field ids allow one dot, so these use dashes.
export const annualKey = (sectionId: string, itemId: string) =>
  `${sectionId}-${itemId}`
export const annualMentorKey = (sectionId: string) => `${sectionId}-mentor`
export const annualGoalKey = (goal: string, part?: string) =>
  part ? `b-goal${goal}-${part}` : `b-goal${goal}`
export const ANNUAL_CHECKIN_KEY = 'checkin'

// Keys inside IdpAnswers.sixMonth.
export const sixMonthUpdateKey = (id: string) => `${id}-update`
export const sixMonthMentorKey = (id: string) => `${id}-mentor`
export const SIX_MONTH_COMMENTS_KEY = 'comments'

/** Every key IdpAnswers.sixMonth can hold. */
function sixMonthKeys(): string[] {
  return [
    ...SIX_MONTH_QUESTIONS.flatMap((q) => [
      sixMonthUpdateKey(q.id),
      sixMonthMentorKey(q.id),
    ]),
    SIX_MONTH_COMMENTS_KEY,
  ]
}

/** Every key IdpAnswers.annual can hold. */
function annualKeys(): string[] {
  return [
    ...ANNUAL_SECTIONS.flatMap((section) => [
      ...section.items.map((item) => annualKey(section.id, item.id)),
      annualMentorKey(section.id),
    ]),
    ...ANNUAL_DEV_GOALS.goals.flatMap((goal) => [
      annualGoalKey(goal),
      ...ANNUAL_DEV_GOALS.parts.map((part) => annualGoalKey(goal, part.id)),
    ]),
    ANNUAL_CHECKIN_KEY,
  ]
}

/** Everything typed into the IDP builder. */
export type IdpAnswers = {
  postdocName: string
  mentorName: string
  /** Free text, e.g. "Molecular Biophysics & Biochemistry". */
  department: string
  /** Postdoc's own answer, by question id. */
  responses: Record<string, string>
  /** "Mentor input/changes", by question id. */
  mentorInput: Record<string, string>
  /** "Notes from Discussion", by alignment question id. */
  alignment: Record<string, string>
  /** Summary & Mutual Expectations → "Additional notes". */
  summaryNotes: string
  /** The Six Month Conversation, by the keys sixMonthKeys() lists. */
  sixMonth: Record<string, string>
  /** The Annual IDP, by the keys annualKeys() lists. */
  annual: Record<string, string>
}

export const EMPTY_IDP: IdpAnswers = {
  postdocName: '',
  mentorName: '',
  department: '',
  responses: {},
  mentorInput: {},
  alignment: {},
  summaryNotes: '',
  sixMonth: {},
  annual: {},
}

/** The longest answer a single IDP field can hold. */
export const MAX_IDP_ANSWER_LENGTH = 10_000

/** The IdpAnswers fields that hold one string each. */
export const IDP_TEXT_FIELDS = [
  'postdocName',
  'mentorName',
  'department',
  'summaryNotes',
] as const
export type IdpTextField = (typeof IDP_TEXT_FIELDS)[number]

/** The IdpAnswers fields that hold a string per question id. */
export type IdpMapField =
  'responses' | 'mentorInput' | 'alignment' | 'sixMonth' | 'annual'

/** The id each field is saved under, e.g. "mentorName" or "responses.goals". */
export const idpFieldId = (field: IdpTextField | IdpMapField, key?: string) =>
  key ? `${field}.${key}` : field

/** Every field id that can be saved. */
export function idpFieldIds(): string[] {
  return [
    ...IDP_TEXT_FIELDS,
    ...IDP_QUESTIONS.map((q) => idpFieldId('responses', q.id)),
    ...IDP_QUESTIONS.filter((q) => q.mentorInput).map((q) =>
      idpFieldId('mentorInput', q.id),
    ),
    ...IDP_ALIGNMENT.map((row) => idpFieldId('alignment', row.id)),
    ...sixMonthKeys().map((key) => idpFieldId('sixMonth', key)),
    ...annualKeys().map((key) => idpFieldId('annual', key)),
  ]
}

/** Saved answers, by field id, as IdpAnswers. Unknown ids are ignored. */
export function idpFromFields(fields: Record<string, string>): IdpAnswers {
  return withIdpFields(EMPTY_IDP, fields)
}

/** `base` with answers by field id written over it. Unknown ids are ignored. */
export function withIdpFields(
  base: IdpAnswers,
  fields: Record<string, string>,
): IdpAnswers {
  const answers: IdpAnswers = {
    ...base,
    responses: { ...base.responses },
    mentorInput: { ...base.mentorInput },
    alignment: { ...base.alignment },
    sixMonth: { ...base.sixMonth },
    annual: { ...base.annual },
  }
  const known = new Set(idpFieldIds())
  for (const [id, value] of Object.entries(fields)) {
    if (!known.has(id)) continue
    const [field, key] = id.split('.') as [IdpTextField | IdpMapField, string?]
    if (key) answers[field as IdpMapField][key] = value
    else answers[field as IdpTextField] = value
  }
  return answers
}

/** The three IDPs, in the order they come up in the first year. */
export type IdpStage = 'initial' | 'six-month' | 'annual'

export const IDP_STAGES: {
  id: IdpStage
  title: string
  /** The PDF's title. */
  documentTitle: string
  /** For the PDF's footer and file name. */
  shortTitle: string
}[] = [
  {
    id: 'initial',
    title: '3-Month IDP',
    documentTitle: '3-Month Individual Development Plan (IDP) Worksheet',
    shortTitle: '3-Month IDP',
  },
  {
    id: 'six-month',
    title: '6-Month IDP',
    documentTitle: '6-Month Individual Development Plan (IDP)',
    shortTitle: '6-Month IDP',
  },
  {
    id: 'annual',
    title: 'Annual IDP',
    documentTitle: 'Annual Individual Development Plan (IDP) for Yale Postdocs',
    shortTitle: 'Annual IDP',
  },
]

/**
 * One page of the IDP builder, listed under its IDP like a workbook section.
 * `fields` are the postdoc's own fields that say whether it's done; mentor
 * boxes don't count, since they're filled in at the meeting. Pages with no
 * fields get no status.
 */
export type IdpPart = {
  id: string
  stage: IdpStage
  title: string
  fields: string[]
}

export const IDP_PARTS: IdpPart[] = [
  {
    id: 'details',
    stage: 'initial',
    title: 'Your details',
    fields: ['postdocName', 'mentorName', 'department'],
  },
  {
    id: 'guidance',
    stage: 'initial',
    title: 'Guidance for the Postdoc',
    fields: IDP_QUESTIONS.map((q) => idpFieldId('responses', q.id)),
  },
  {
    id: 'alignment',
    stage: 'initial',
    title: 'Aligning Expectations with Your Mentor',
    fields: IDP_ALIGNMENT.map((row) => idpFieldId('alignment', row.id)),
  },
  {
    id: 'summary',
    stage: 'initial',
    title: 'Summary & Mutual Expectations',
    fields: [],
  },
  {
    id: 'acknowledgement',
    stage: 'initial',
    title: 'Acknowledgement',
    fields: [],
  },
  {
    id: 'six-month-guidance',
    stage: 'six-month',
    title: '6-Month IDP Guidance',
    fields: [],
  },
  {
    id: 'six-month-updates',
    stage: 'six-month',
    title: 'Updates on Your 3-Month IDP',
    fields: SIX_MONTH_QUESTIONS.map((q) =>
      idpFieldId('sixMonth', sixMonthUpdateKey(q.id)),
    ),
  },
  {
    id: 'six-month-comments',
    stage: 'six-month',
    title: 'Additional Comments',
    fields: [],
  },
  {
    id: 'annual-about',
    stage: 'annual',
    title: 'Purpose and Review Cycle',
    fields: [],
  },
  ...ANNUAL_SECTIONS.map((section): IdpPart => ({
    id: `annual-${section.id}`,
    stage: 'annual',
    title: section.title,
    fields: [
      ...section.items.map((item) =>
        idpFieldId('annual', annualKey(section.id, item.id)),
      ),
      // Section B asks for at least three goals.
      ...(section.id === 'b'
        ? ANNUAL_DEV_GOALS.goals
            .slice(0, 3)
            .map((goal) => idpFieldId('annual', annualGoalKey(goal)))
        : []),
    ],
  })),
  {
    id: 'annual-acknowledgement',
    stage: 'annual',
    title: 'Check-in & Acknowledgement',
    fields: [idpFieldId('annual', ANNUAL_CHECKIN_KEY)],
  },
]

/** The value saved under a field id, e.g. "responses.goals". */
export function idpFieldValue(answers: IdpAnswers, fieldId: string): string {
  const [field, key] = fieldId.split('.') as [
    IdpTextField | IdpMapField,
    string?,
  ]
  return (
    (key
      ? answers[field as IdpMapField][key]
      : answers[field as IdpTextField]) ?? ''
  )
}

/** Done, in progress or not started, like a workbook section; null if there's nothing to fill in. */
export function idpPartStatus(
  part: IdpPart,
  answers: IdpAnswers,
): 'done' | 'in-progress' | 'not-started' | null {
  if (part.fields.length === 0) return null
  const filled = part.fields.filter(
    (id) => idpFieldValue(answers, id).trim() !== '',
  ).length
  if (filled === part.fields.length) return 'done'
  return filled > 0 ? 'in-progress' : 'not-started'
}

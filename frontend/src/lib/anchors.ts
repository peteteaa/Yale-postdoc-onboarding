// Ids for linking straight to part of the Workbook or IDP builder page, e.g.
// from the first-year plan. They come from the paper workbook's numbering, so
// a link says what the workbook says: "Workbook 3.6.1", "IDP section 4".

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * The id of a workbook section or part, from its number: "3.6.1" is
 * "wb-3-6-1". Unnumbered parts go under their section's number, e.g.
 * "3.5 Case Scenario 1".
 */
export function workbookAnchor(ref: string): string {
  return `wb-${slug(ref)}`
}

/** A link to a workbook section or part, by its number. */
export function workbookHref(ref: string): string {
  return `/workbook#${workbookAnchor(ref)}`
}

/** The id of a numbered Initial IDP question, 1 to 8. */
export function idpQuestionAnchor(n: number): string {
  return `idp-section-${n}`
}

/** A link to the IDP builder, or to one of its numbered questions. */
export function idpHref(n?: number): string {
  return n === undefined ? '/idp' : `/idp#${idpQuestionAnchor(n)}`
}

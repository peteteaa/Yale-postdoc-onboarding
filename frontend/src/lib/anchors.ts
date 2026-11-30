// Ids for linking straight to part of a Workbook section page or the IDP
// builder, e.g. from the first-year plan. They come from the workbook's
// numbering, so a link says what the page says: "Workbook 3.5.1", "IDP
// section 4". workbookHref in data/workbook builds the workbook links, since
// it knows which section page each number is on.

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/**
 * The id of a workbook section or part, from its number: "3.5.1" is
 * "wb-3-5-1". Unnumbered parts go under their section's number, e.g.
 * "3.4 Case Scenario 1".
 */
export function workbookAnchor(ref: string): string {
  return `wb-${slug(ref)}`
}

/** The id of a numbered Initial IDP question, 1 to 8. */
export function idpQuestionAnchor(n: number): string {
  return `idp-section-${n}`
}

/** A link to the IDP builder, or to one of its numbered questions. */
export function idpHref(n?: number): string {
  return n === undefined ? '/idp' : `/idp#${idpQuestionAnchor(n)}`
}

/**
 * Bento layout planning: splits a list of cards into rows whose column
 * spans always add up to the grid's 6 columns, so the grid never has holes
 * whatever the number of cards.
 */

/** Rows cycle through these patterns, for rhythm. Each sums to 6. */
const patterns: ReadonlyArray<ReadonlyArray<number>> = [[4, 2], [2, 2, 2], [2, 4], [3, 3]]

/** How the last cards fill a row when fewer remain than the next pattern needs. */
const remainder: Record<number, ReadonlyArray<number>> = { 1: [6], 2: [3, 3], 3: [2, 2, 2] }

/**
 * The column span (out of 6) of each card. `featured[i]` asks for card i to
 * get a wide slot: within a row, a featured card swaps into the widest one.
 */
export const bentoSpans = (featured: ReadonlyArray<boolean>): ReadonlyArray<number> => {
  const spans: Array<number> = []
  let next = 0
  while (spans.length < featured.length) {
    const left = featured.length - spans.length
    let row = patterns[next % patterns.length]!
    next++
    if (row.length > left) row = remainder[left] ?? row.slice(0, left)
    // Never leave one card alone on the last row: take one more (or one
    // fewer) card in this row instead.
    else if (left - row.length === 1) row = row.length === 2 ? [2, 2, 2] : [4, 2]
    const start = spans.length
    const rowSpans = [...row]
    const widest = Math.max(...rowSpans)
    const featuredIndex = rowSpans.findIndex((_, k) => featured[start + k] === true)
    const widestIndex = rowSpans.indexOf(widest)
    if (featuredIndex !== -1 && rowSpans[featuredIndex] !== widest) {
      rowSpans[widestIndex] = rowSpans[featuredIndex]!
      rowSpans[featuredIndex] = widest
    }
    spans.push(...rowSpans)
  }
  return spans
}

/** Tailwind needs whole class names: spans on large screens. */
export const spanClass: Record<number, string> = {
  2: "lg:col-span-2",
  3: "lg:col-span-3",
  4: "lg:col-span-4",
  6: "lg:col-span-6"
}

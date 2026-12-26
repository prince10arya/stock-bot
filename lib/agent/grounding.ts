// Groundedness check: every number in an answer should come from tool data.
// ponytail: matches values, not which company they belong to. A swapped
// AAPL/MSFT figure passes. Upgrade to a judge model if that matters.

const SCALES: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
  t: 1e12,
  trillion: 1e12
}
const MONTHS =
  '(?:January|February|March|April|May|June|July|August|September|October|November|December)'
const NOT_FIGURES = [
  /\[\d+(?:\s*,\s*\d+)*\]/g, // citations
  /\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z?)?/g, // ISO dates
  new RegExp(`${MONTHS}\\s+\\d{1,2}(?:,?\\s+\\d{4})?`, 'gi'),
  new RegExp(`\\d{1,2}\\s+${MONTHS}(?:\\s+\\d{4})?`, 'gi'),
  /52[- ]week/gi,
  /^\s*\d+\.\s/gm // list numbers
]
const NUMBER =
  /(?<![A-Za-z\d.])(\$)?(\d[\d,]*(?:\.\d+)?)(\s*%|\s*(?:thousand|million|billion|trillion|bn|[kmbt])(?![A-Za-z]))?/gi

/** Models write look-alike spaces and hyphens. Turn them into plain ones. */
export function plainText(text: string): string {
  return text.normalize('NFKC').replace(/[\u2010-\u2015\u2212]/g, '-')
}

type Figure = {
  shown: string
  value: number
  percent: boolean
  /** How far the data may be from the value and still round to it. */
  tolerance: number
  /** A plain small integer or a year, which is rarely a financial figure. */
  incidental: boolean
}

function figuresIn(text: string): Figure[] {
  const cleaned = NOT_FIGURES.reduce(
    (result, pattern) => result.replace(pattern, ' '),
    plainText(text)
  )

  return Array.from(cleaned.matchAll(NUMBER), match => {
    const [shown, currency, digits, suffix = ''] = match
    const unit = suffix.trim().toLowerCase()
    const scale = SCALES[unit] ?? 1
    const plain = digits.replaceAll(',', '')
    const decimals = plain.split('.')[1]?.length ?? 0
    const number = Number(plain)
    return {
      shown: shown.trim(),
      value: number * scale,
      percent: unit === '%',
      tolerance: 0.5 * 10 ** -decimals * scale * 1.000001,
      incidental:
        !currency &&
        !unit &&
        decimals === 0 &&
        (number <= 12 || (number >= 1900 && number <= 2100))
    }
  })
}

type Known = { value: number; percent: boolean }

/**
 * All values present in tool results, converted to plain units.
 * Field names carry the unit: "...Percent" and "...Billions".
 */
function valuesIn(data: unknown, key = ''): Known[] {
  if (typeof data === 'number') {
    const scale = key.endsWith('Billions') ? 1e9 : 1
    return [
      { value: Math.abs(data) * scale, percent: key.includes('Percent') }
    ]
  }
  if (typeof data === 'string') {
    return figuresIn(data)
  }
  if (data && typeof data === 'object') {
    return Object.entries(data).flatMap(([name, value]) =>
      name === 'sourceId' ? [] : valuesIn(value, name)
    )
  }
  return []
}

/** Figures in the answer that no tool result supports. */
export function ungroundedNumbers(answer: string, data: unknown[]): string[] {
  const known = valuesIn(data)

  return figuresIn(answer)
    .filter(
      figure =>
        !figure.incidental &&
        !known.some(
          // A percentage must come from a percentage, not from dollars.
          ({ value, percent }) =>
            (!figure.percent || percent) &&
            Math.abs(value - figure.value) <= figure.tolerance
        )
    )
    .map(figure => figure.shown)
}

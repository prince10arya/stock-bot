// The "retrieval" half of RAG: small, fresh facts fetched live for each question.
// Docs: https://finnhub.io/docs/api

const BASE_URL = 'https://finnhub.io/api/v1'
const TIMEOUT_MS = 8000
const NEWS_DAYS = 7
const NEWS_LIMIT = 5
const SUMMARY_CHARS = 280
const TICKER = /^[A-Z][A-Z0-9.\-]{0,9}$/

export type Source = { title: string; url?: string }
export type Item = { data: Record<string, unknown>; source: Source }

export type Market = {
  quote(symbol: string): Promise<Item[]>
  fundamentals(symbol: string): Promise<Item[]>
  news(symbol: string): Promise<Item[]>
}

/** An expected failure with a message that is safe to show to the model and user. */
export class DataError extends Error {}

const STATUS_MESSAGES: Record<number, string> = {
  401: 'The market data key was rejected. Check FINNHUB_API_KEY.',
  403: 'This data is not available on the current Finnhub plan.',
  429: 'Market data rate limit reached. Try again in a minute.'
}

type Options = {
  apiKey?: string
  fetchImpl?: typeof fetch
  now?: () => Date
}

export function createFinnhub({
  apiKey = process.env.FINNHUB_API_KEY,
  fetchImpl = fetch,
  now = () => new Date()
}: Options = {}): Market {
  async function get(path: string, params: Record<string, string>) {
    if (!apiKey) {
      throw new DataError('Market data is off: FINNHUB_API_KEY is missing.')
    }

    let response: Response
    try {
      response = await fetchImpl(
        `${BASE_URL}${path}?${new URLSearchParams(params)}`,
        {
          headers: { 'X-Finnhub-Token': apiKey },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          // Next.js caches fetch by default; prices must be fresh.
          cache: 'no-store'
        }
      )
    } catch {
      throw new DataError('The market data service did not respond.')
    }

    if (!response.ok) {
      throw new DataError(
        STATUS_MESSAGES[response.status] ??
          `Market data request failed (${response.status}).`
      )
    }
    return response.json()
  }

  return {
    async quote(input) {
      const symbol = toTicker(input)
      const quote = await get('/quote', { symbol })
      // Finnhub answers an unknown ticker with zeros, not an error.
      if (!quote.c || !quote.t) {
        throw new DataError(`No quote found for ${symbol}.`)
      }

      const asOf = new Date(quote.t * 1000).toISOString()
      const change = quote.c - quote.pc
      return [
        {
          data: compact({
            symbol,
            price: round(quote.c),
            changeUSD: round(change),
            changePercent: quote.pc
              ? round((change / quote.pc) * 100)
              : undefined,
            open: round(quote.o),
            dayHigh: round(quote.h),
            dayLow: round(quote.l),
            previousClose: round(quote.pc),
            asOf
          }),
          source: {
            title: `Finnhub quote for ${symbol}, as of ${asOf.slice(0, 16).replace('T', ' ')} UTC`
          }
        }
      ]
    },

    async fundamentals(input) {
      const symbol = toTicker(input)
      const [profile, basics] = await Promise.all([
        get('/stock/profile2', { symbol }),
        get('/stock/metric', { symbol, metric: 'all' })
      ])
      const metric = basics.metric ?? {}
      if (!profile.name && Object.keys(metric).length === 0) {
        throw new DataError(`No fundamentals found for ${symbol}.`)
      }

      return [
        {
          data: compact({
            symbol,
            name: profile.name,
            industry: profile.finnhubIndustry,
            currency: profile.currency,
            marketCapBillions: round(profile.marketCapitalization / 1000),
            peRatioTTM: round(metric.peTTM),
            priceToSalesTTM: round(metric.psTTM),
            epsTTM: round(metric.epsTTM),
            netMarginPercentTTM: round(metric.netProfitMarginTTM),
            revenueGrowthPercentTTM: round(metric.revenueGrowthTTMYoy),
            dividendYieldPercent: round(metric.dividendYieldIndicatedAnnual),
            high52Week: round(metric['52WeekHigh']),
            low52Week: round(metric['52WeekLow']),
            beta: round(metric.beta)
          }),
          source: { title: `Finnhub company fundamentals for ${symbol}` }
        }
      ]
    },

    async news(input) {
      const symbol = toTicker(input)
      const from = new Date(now().getTime() - NEWS_DAYS * 86_400_000)
      const articles = await get('/company-news', {
        symbol,
        from: isoDay(from),
        to: isoDay(now())
      })
      if (!Array.isArray(articles)) return []

      return [...articles]
        .sort((a, b) => b.datetime - a.datetime)
        .slice(0, NEWS_LIMIT)
        .map(article => ({
          data: compact({
            symbol,
            headline: article.headline,
            publisher: article.source,
            date: isoDay(new Date(article.datetime * 1000)),
            summary: String(article.summary ?? '').slice(0, SUMMARY_CHARS)
          }),
          source: {
            title: `${article.source}: ${article.headline}`,
            url: webUrl(article.url)
          }
        }))
    }
  }
}

function toTicker(input: string): string {
  const symbol = input.trim().toUpperCase()
  if (!TICKER.test(symbol)) {
    throw new DataError(`"${symbol.slice(0, 20)}" is not a stock ticker.`)
  }
  return symbol
}

const isoDay = (date: Date) => date.toISOString().slice(0, 10)

function round(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(value * 100) / 100
    : undefined
}

/** Drop missing values so the model never sees "null" and guesses around it. */
function compact(record: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined)
  )
}

/** Article links come from third parties: allow only web addresses. */
function webUrl(url: unknown): string | undefined {
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : undefined
}

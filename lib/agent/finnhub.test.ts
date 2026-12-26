import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFinnhub, DataError } from './finnhub.ts'

const NOW = new Date('2026-12-24T12:00:00Z')

function fakeFetch(routes: Record<string, unknown>, status = 200) {
  const calls: URL[] = []
  const fetchImpl = (async (input: string) => {
    const url = new URL(input)
    calls.push(url)
    const path = url.pathname.replace('/api/v1', '')
    return new Response(JSON.stringify(routes[path] ?? {}), { status })
  }) as unknown as typeof fetch
  return { fetchImpl, calls }
}

const market = (fetchImpl: typeof fetch, apiKey = 'test-key') =>
  createFinnhub({ apiKey, fetchImpl, now: () => NOW })

test('quote returns price, change and an as-of time', async () => {
  const { fetchImpl } = fakeFetch({
    '/quote': { c: 110, o: 101, h: 111, l: 100, pc: 100, t: 1798034400 }
  })

  const [item] = await market(fetchImpl).quote(' aapl ')

  assert.equal(item.data.symbol, 'AAPL')
  assert.equal(item.data.price, 110)
  assert.equal(item.data.changeUSD, 10)
  assert.equal(item.data.changePercent, 10)
  assert.match(item.source.title, /AAPL.*UTC/)
})

test('an all-zero quote means the ticker is unknown', async () => {
  const { fetchImpl } = fakeFetch({ '/quote': { c: 0, pc: 0, t: 0 } })

  await assert.rejects(market(fetchImpl).quote('ZZZZ'), /No quote found/)
})

test('fundamentals converts market cap to billions and drops missing values', async () => {
  const { fetchImpl } = fakeFetch({
    '/stock/profile2': {
      name: 'Apple Inc',
      currency: 'USD',
      marketCapitalization: 3500123
    },
    '/stock/metric': { metric: { peTTM: 34.567 } }
  })

  const [item] = await market(fetchImpl).fundamentals('AAPL')

  assert.equal(item.data.marketCapBillions, 3500.12)
  assert.equal(item.data.peRatioTTM, 34.57)
  assert.equal('epsTTM' in item.data, false)
})

test('news asks for the last 7 days and returns the newest five with safe links', async () => {
  const articles = Array.from({ length: 7 }, (_, index) => ({
    headline: `Headline ${index}`,
    source: 'Wire',
    datetime: 1798000000 + index,
    summary: 'x'.repeat(500),
    url: index === 6 ? 'javascript:alert(1)' : `https://example.com/${index}`
  }))
  const { fetchImpl, calls } = fakeFetch({ '/company-news': articles })

  const items = await market(fetchImpl).news('AAPL')

  assert.equal(calls[0].searchParams.get('from'), '2026-12-17')
  assert.equal(calls[0].searchParams.get('to'), '2026-12-24')
  assert.equal(items.length, 5)
  assert.equal(items[0].data.headline, 'Headline 6')
  assert.equal(items[0].source.url, undefined)
  assert.equal(items[1].source.url, 'https://example.com/5')
  assert.ok(String(items[0].data.summary).length <= 280)
})

test('a bad ticker is rejected before any request is made', async () => {
  const { fetchImpl, calls } = fakeFetch({})

  await assert.rejects(market(fetchImpl).quote('AAPL&token=x'), DataError)
  assert.equal(calls.length, 0)
})

for (const [status, message] of [
  [429, /rate limit/i],
  [403, /plan/i],
  [500, /500/]
] as const) {
  test(`HTTP ${status} becomes a readable error`, async () => {
    const { fetchImpl } = fakeFetch({}, status)

    await assert.rejects(market(fetchImpl).quote('AAPL'), message)
  })
}

test('a missing key is reported without calling the service', async () => {
  const { fetchImpl, calls } = fakeFetch({})

  await assert.rejects(market(fetchImpl, '').quote('AAPL'), /FINNHUB_API_KEY/)
  assert.equal(calls.length, 0)
})

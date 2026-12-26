import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MockLanguageModelV1, convertArrayToReadableStream } from 'ai/test'
import {
  describeError,
  runAgent,
  trimHistory,
  type Widget
} from './agent.ts'
import { DataError, type Market } from './finnhub.ts'

const usage = { promptTokens: 1, completionTokens: 1 }
const finish = (finishReason: 'stop' | 'tool-calls') => ({
  type: 'finish' as const,
  finishReason,
  usage
})
const call = (toolName: string, args: object, id = toolName) => ({
  type: 'tool-call' as const,
  toolCallType: 'function' as const,
  toolCallId: id,
  toolName,
  args: JSON.stringify(args)
})
const text = (textDelta: string) => ({
  type: 'text-delta' as const,
  textDelta
})

/** A model that replays one scripted stream per step. */
function scriptedModel(...steps: any[][]) {
  let step = 0
  return new MockLanguageModelV1({
    doStream: async () => ({
      stream: convertArrayToReadableStream(steps[step++] ?? [finish('stop')]),
      rawCall: { rawPrompt: null, rawSettings: {} }
    })
  })
}

const market: Market = {
  quote: async symbol => [
    { data: { symbol, price: 110 }, source: { title: `${symbol} quote` } }
  ],
  fundamentals: async () => {
    throw new DataError('Not on your plan.')
  },
  news: async () => []
}

async function run(model: MockLanguageModelV1) {
  const chunks: string[] = []
  const widgets: Widget[] = []
  const result = await runAgent({
    model,
    market,
    messages: [{ role: 'user', content: 'question' }],
    onText: chunk => chunks.push(chunk),
    onWidget: widget => widgets.push(widget)
  })
  return { ...result, streamed: chunks.join(''), widgets }
}

test('calls a data tool, then answers with numbered sources', async () => {
  const result = await run(
    scriptedModel(
      [
        call('get_quote', { symbol: 'AAPL' }, 'a'),
        call('get_quote', { symbol: 'MSFT' }, 'b'),
        finish('tool-calls')
      ],
      [text('AAPL is 110 [1].'), finish('stop')]
    )
  )

  assert.equal(result.streamed, 'AAPL is 110 [1].')
  assert.deepEqual(
    result.sources.map(source => [source.id, source.title]),
    [
      [1, 'AAPL quote'],
      [2, 'MSFT quote']
    ]
  )
  assert.deepEqual(result.toolCalls[0], {
    name: 'get_quote',
    args: { symbol: 'AAPL' }
  })
  assert.equal(result.responseMessages.at(-1)?.role, 'assistant')
})

test('a data error reaches the model as a tool result, not a crash', async () => {
  const result = await run(
    scriptedModel(
      [call('get_fundamentals', { symbol: 'AAPL' }), finish('tool-calls')],
      [text('I do not have that.'), finish('stop')]
    )
  )

  assert.deepEqual(result.toolResults[0], { error: 'Not on your plan.' })
  assert.equal(result.streamed, 'I do not have that.')
})

test('show_widget hands the widget to the UI', async () => {
  const result = await run(
    scriptedModel(
      [
        call('show_widget', { widget: 'chart', symbol: 'AAPL' }),
        finish('tool-calls')
      ],
      [finish('stop')]
    )
  )

  assert.deepEqual(result.widgets, [
    { widget: 'chart', symbol: 'AAPL', compareWith: [] }
  ])
  assert.equal(result.streamed, '')
})

test('a chart without a ticker is refused', async () => {
  const result = await run(
    scriptedModel(
      [call('show_widget', { widget: 'chart' }), finish('tool-calls')],
      [text('Which ticker?'), finish('stop')]
    )
  )

  assert.equal(result.widgets.length, 0)
})

test('an empty reply still tells the user something', async () => {
  const result = await run(scriptedModel([finish('stop')]))

  assert.match(result.streamed, /could not finish/i)
})

test('a model error is thrown to the caller', async () => {
  const model = scriptedModel([
    { type: 'error', error: new Error('429 too many requests') }
  ])

  await assert.rejects(run(model), /429/)
})

test('history keeps the last turns and drops old tool data', () => {
  const history = [1, 2, 3].flatMap(turn => [
    { id: `u${turn}`, role: 'user' as const, content: `q${turn}` },
    {
      id: `t${turn}`,
      role: 'tool' as const,
      content: [
        {
          type: 'tool-result' as const,
          toolCallId: `c${turn}`,
          toolName: 'get_quote',
          result: { price: 1 }
        }
      ]
    }
  ])

  const trimmed = trimHistory(history, 2)

  assert.equal(trimmed.length, 4)
  assert.equal(trimmed[0].content, 'q2')
  assert.equal('id' in trimmed[0], false)
  assert.doesNotMatch(JSON.stringify(trimmed), /price/)
})

test('API failures become messages that say what to do', () => {
  assert.match(describeError({ statusCode: 401 }), /GROQ_API_KEY/)
  assert.match(describeError({ statusCode: 404 }), /GROQ_MODEL/)
  assert.match(describeError({ lastError: { statusCode: 429 } }), /rate limit/i)
  assert.doesNotMatch(describeError(new Error('secret detail')), /secret/)
})

test('a model sending null for unused fields still works', async () => {
  const result = await run(
    scriptedModel(
      [
        call('show_widget', {
          widget: 'market_heatmap',
          symbol: null,
          compareWith: null
        }),
        finish('tool-calls')
      ],
      [finish('stop')]
    )
  )

  assert.deepEqual(result.widgets, [
    { widget: 'market_heatmap', symbol: undefined, compareWith: [] }
  ])
})

test('citation marks are shown in the same style as the source list', async () => {
  const result = await run(
    scriptedModel([text('Up \u30101\u3011\u30102\u3011'), finish('stop')])
  )

  assert.equal(result.streamed, 'Up [1][2]')
})

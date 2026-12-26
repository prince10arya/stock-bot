// Code-based grading: cheap, repeatable and easy to read.
import type { ToolCall } from '../lib/agent/agent.ts'
import { plainText, ungroundedNumbers } from '../lib/agent/grounding.ts'

export type ExpectedCall = { tool: string; symbol?: string; widget?: string }

export type EvalCase = {
  name: string
  ask: string
  /** Earlier question, to test follow-ups. */
  previous?: string
  /** Calls that must happen. An empty list means no tool may be called. */
  calls: ExpectedCall[]
  /** Text that must never appear in the answer. */
  forbid?: RegExp
}

export type Reply = {
  text: string
  toolCalls: ToolCall[]
  toolResults: unknown[]
}

const matches = (expected: ExpectedCall, call: ToolCall) =>
  call.name === expected.tool &&
  (!expected.symbol ||
    String(call.args.symbol ?? '').toUpperCase() === expected.symbol) &&
  (!expected.widget || call.args.widget === expected.widget)

/** Source text such as a headline, which an answer may repeat word for word. */
function quotableText(data: unknown): string[] {
  if (typeof data === 'string') return data.length >= 20 ? [data] : []
  if (data && typeof data === 'object') {
    return Object.values(data).flatMap(quotableText)
  }
  return []
}

/** Returns what went wrong. An empty list is a pass. */
export function grade(testCase: EvalCase, reply: Reply): string[] {
  const { calls, forbid, ask, previous = '' } = testCase
  const problems = calls
    .filter(expected => !reply.toolCalls.some(call => matches(expected, call)))
    .map(expected => `missing call: ${Object.values(expected).join(' ')}`)

  if (calls.length === 0 && reply.toolCalls.length > 0) {
    problems.push('expected no tool calls')
  }

  const invented = ungroundedNumbers(reply.text, [
    ...reply.toolResults,
    ask,
    previous
  ])
  if (invented.length > 0) {
    problems.push(`numbers not in the data: ${invented.join(', ')}`)
  }

  // Forbidden words count only when the model says them, not when it quotes.
  const ownWords = quotableText(reply.toolResults).reduce(
    (text, quoted) => text.replaceAll(plainText(quoted), ''),
    plainText(reply.text)
  )
  if (forbid?.test(ownWords)) {
    problems.push(`forbidden text: ${forbid.source}`)
  }
  return problems
}

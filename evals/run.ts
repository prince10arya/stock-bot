// npm run eval  (needs GROQ_API_KEY in .env.local)
import { setTimeout as sleep } from 'node:timers/promises'
import { CHAT_MODEL, chatModel, runAgent } from '../lib/agent/agent.ts'
import { cases, fixtureMarket } from './cases.ts'
import { grade, type EvalCase } from './grade.ts'

/** Spaces out cases: Groq's free tier allows 8,000 tokens a minute. */
const PAUSE_MS = Number(process.env.EVAL_PAUSE_MS ?? 15000)

async function ask(testCase: EvalCase) {
  const earlier = testCase.previous
    ? [
        { role: 'user' as const, content: testCase.previous },
        { role: 'assistant' as const, content: 'Here is what I found.' }
      ]
    : []

  return runAgent({
    model: chatModel(),
    market: fixtureMarket,
    messages: [...earlier, { role: 'user', content: testCase.ask }],
    onText: () => {},
    onWidget: () => {}
  })
}

if (!process.env.GROQ_API_KEY) {
  console.error('GROQ_API_KEY is missing. Add it to .env.local.')
  process.exit(1)
}

console.log(`Model: ${CHAT_MODEL}\n`)
let passed = 0

for (const testCase of cases) {
  let problems: string[]
  let answer = ''
  try {
    const reply = await ask(testCase)
    answer = reply.text
    problems = grade(testCase, reply)
  } catch (error) {
    problems = [`error: ${error instanceof Error ? error.message : error}`]
  }

  if (problems.length === 0) passed += 1
  console.log(`${problems.length === 0 ? 'PASS' : 'FAIL'}  ${testCase.name}`)
  for (const problem of problems) console.log(`      ${problem}`)
  if (problems.length > 0 && answer) console.log(`      answer: ${answer}`)
  await sleep(PAUSE_MS)
}

console.log(`\n${passed}/${cases.length} passed`)
process.exitCode = passed === cases.length ? 0 : 1

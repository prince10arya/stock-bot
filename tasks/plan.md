# Plan: grounded stock answers + AI tests

## What we build
1. The bot fetches real data (quote, fundamentals, news) and answers from it, with numbered sources.
2. Tests: offline unit tests, plus an eval set that checks tool choice, ticker and numbers against the data.

## Architecture: one agent with a tool loop
`question -> model <-> tools (max 4 steps) -> answer + widgets + sources`

Why: a single tool-calling model is the simplest design that fits (Anthropic, "Building effective agents").
No framework, no multi-agent, no vector database.

## Decisions
| Decision | Reason |
|---|---|
| Chat model `openai/gpt-oss-120b` on Groq (override: `GROQ_MODEL`) | Project owner chose Groq; the model is on Groq's live list |
| No separate off-topic filter | The system prompt declines off-topic questions and an eval checks it |
| `streamText` + `maxSteps` instead of `streamUI` | `streamUI` cannot run multi-step tool calls |
| Retrieval = live Finnhub calls, no embeddings | The data is small, structured and changes by the minute |
| Code builds the source list, not the model | The model cannot invent a source URL |
| Old tool results are removed from history | Stale prices and token cost |
| Node's built-in test runner | No new dependency |

## Risks
| Risk | Mitigation |
|---|---|
| Tool calling unverified on the hosted endpoint | Eval set run with a real key |
| Finnhub free plan may refuse an endpoint | Tool returns a readable error; the model says so |
| Prompt injection through news text | Tools are read-only, images not rendered, prompt marks data as data |

## Not included
Watchlist, filings Q&A, rate limiting, a move off `ai/rsc`.

# Tasks

- [x] 1. Data layer (`lib/agent/finnhub.ts`). Done when: tests cover good data, unknown symbol, 429, 403, missing key.
- [x] 2. Tools and agent loop (`lib/agent/agent.ts`). Done when: a mock model calls a tool, gets data, answers, and sources are numbered.
- [x] 3. Gate: removed. The decision model example was only a reference for calling NVIDIA. Chat now runs on Groq.
- [x] 4. Number check (`lib/agent/grounding.ts`). Done when: rounded values pass and invented values are flagged.
- [x] Checkpoint: `npm test` passes.
- [x] 5. Chat UI (`lib/chat/actions.tsx`, `components/sources.tsx`). Done when: build passes.
- [x] 6. Eval set (`evals/`). Done when: `npm run eval` prints a pass or fail per case.
- [x] 7. `docs/architecture.html`. Done when: readable at phone and desktop width.
- [x] Checkpoint: tests, type check and build pass.
- [x] Live run with the first NVIDIA model: evals 12/12, chat checked in the browser.
- [x] Live run with real Finnhub data: quote, profile, metrics and news return data.
- [x] Live run on Groq (openai/gpt-oss-120b): evals 12/12, live data, chat checked in the browser.

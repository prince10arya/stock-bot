# StockBot on Groq — Codebase Documentation

> **Lightning-fast AI chatbot** that responds with live interactive stock charts, financials, news, screeners, and more — powered by [Groq](https://groq.com) and [TradingView](https://www.tradingview.com/).

> **Design system**: Claude/Anthropic-inspired warm parchment aesthetic. See [`DESIGN.md`](./DESIGN.md) for the full spec. Key tokens: Parchment `#f5f4ed` background, Terracotta `#c96442` accent, Lora serif headlines, Inter sans UI text, warm-toned neutrals only.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Architecture](#architecture)
5. [Data Flow](#data-flow)
6. [Core Modules](#core-modules)
   - [lib/chat/actions.tsx](#libchatactionstsx)
   - [lib/types.ts](#libtypests)
   - [lib/utils.ts](#libutilsts)
7. [Components](#components)
   - [Layout & Shell](#layout--shell)
   - [Chat Components](#chat-components)
   - [Stock / TradingView Widgets](#stock--tradingview-widgets)
   - [UI Primitives](#ui-primitives)
8. [AI Tools Reference](#ai-tools-reference)
9. [Hooks](#hooks)
10. [Environment Variables](#environment-variables)
11. [Scripts & Commands](#scripts--commands)
12. [Known Architectural Issues](#known-architectural-issues)

---

## Project Overview

StockBot is a **Generative UI chatbot** built on the Vercel AI SDK RSC (`ai/rsc`) framework. The agent (gpt-oss-120b on Groq, with tool calling) fetches market data, answers with sources and shows TradingView widgets. See [`docs/architecture.html`](./docs/architecture.html).

**Key capabilities:**

| Capability | How |
|---|---|
| Stock charts | TradingView `AdvancedChart` widget |
| Live price + history | TradingView `SymbolOverview` widget |
| Company financials | TradingView `Financials` widget |
| Latest news | TradingView `Timeline` widget |
| Stock screener | TradingView `ScreenerWidget` |
| Market overview | TradingView `MarketOverview` widget |
| Market heatmap | TradingView `MarketHeatMap` widget |
| ETF heatmap | TradingView `ETFHeatMap` widget |
| Trending stocks | TradingView `HotLists` widget |
| Ticker tape | TradingView `Ticker` tape (always visible on empty screen) |

---

## Tech Stack

| Layer | Technology | Version |
|---|---|---|
| Framework | Next.js (App Router, Turbopack) | 14.2.4 |
| Language | TypeScript | ^5.5.2 |
| AI SDK | Vercel AI SDK (`ai`) | ^3.2.16 |
| LLM Provider | Groq API (OpenAI-compatible, via `@ai-sdk/openai`) | 0.0.66 |
| LLM Model | `openai/gpt-oss-120b` (override: `GROQ_MODEL`) | — |
| UI Components | Radix UI primitives + shadcn/ui convention | ^1–2.x |
| Styling | Tailwind CSS | ^3.4.4 |
| Animations | Framer Motion | ^11.2.12 |
| Font | Geist Sans & Geist Mono | ^1.3.0 |
| Toasts | Sonner | ^1.5.0 |
| Markdown | react-markdown + remark-gfm | ^8 / ^3 |
| Schema validation | Zod | ^3.23.8 |
| ID generation | nanoid (custom alphabet, 7-char) | ^5.0.7 |
| Package manager | pnpm | 8.6.3 |

---

## Project Structure

```
stockbot-on-groq/
├── app/
│   ├── (chat)/                   # Route group — the main chat UI
│   │   ├── layout.tsx            # Chat-specific layout wrapper
│   │   └── page.tsx              # "/" route — renders <Chat>
│   ├── new/                      # "/new" route — redirects/creates a new chat
│   ├── actions.ts                # Top-level server action (checkApiKey)
│   ├── error.tsx                 # Next.js error boundary
│   ├── globals.css               # Global CSS / Tailwind base
│   └── layout.tsx                # Root layout (font, Header, Providers)
│
├── components/
│   ├── chat.tsx                  # Root chat orchestrator (client)
│   ├── chat-list.tsx             # Renders the message list
│   ├── chat-panel.tsx            # Bottom panel: example chips + prompt form
│   ├── prompt-form.tsx           # Textarea + submit button
│   ├── button-scroll-to-bottom.tsx
│   ├── empty-screen.tsx          # Shown when no messages yet
│   ├── header.tsx                # Sticky top bar (logo, GitHub link)
│   ├── footer.tsx                # Footer disclaimer text
│   ├── markdown.tsx              # Renders markdown via react-markdown
│   ├── missing-api-key-banner.tsx # Warning banner when GROQ_API_KEY missing
│   ├── model-selector.tsx        # (UI only — model is hardcoded server-side)
│   ├── providers.tsx             # next-themes ThemeProvider wrapper
│   ├── theme-toggle.tsx          # 'use client' component using useTheme from next-themes
│   ├── external-link.tsx         # Styled <a> for external URLs
│   │
│   ├── stocks/
│   │   ├── message.tsx           # BotCard, BotMessage, UserMessage, SpinnerMessage
│   │   └── spinner.tsx           # Loading spinner SVG
│   │
│   ├── tradingview/              # One file per TradingView widget (10 total)
│   │   ├── stock-chart.tsx
│   │   ├── stock-price.tsx
│   │   ├── stock-financials.tsx
│   │   ├── stock-news.tsx
│   │   ├── stock-screener.tsx
│   │   ├── market-overview.tsx
│   │   ├── market-heatmap.tsx
│   │   ├── market-trending.tsx
│   │   ├── etf-heatmap.tsx
│   │   └── ticker-tape.tsx
│   │
│   └── ui/                       # shadcn/ui primitives (button, icons, etc.)
│
├── lib/
│   ├── chat/
│   │   └── actions.tsx           # Server action: streams the agent into the chat
│   ├── hooks/
│   │   ├── use-copy-to-clipboard.tsx
│   │   ├── use-enter-submit.tsx
│   │   ├── use-local-storage.ts
│   │   ├── use-scroll-anchor.tsx
│   │   └── use-streamable-text.ts
│   ├── types.ts                  # Shared TypeScript types
│   └── utils.ts                  # cn(), nanoid, fetcher, formatDate, ResultCode
│
├── .env                          # Local secrets (gitignored)
├── .env.example                  # Template for required env vars
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## Architecture

One model, four tools, at most four model calls per question. Full explanation: [`docs/architecture.html`](./docs/architecture.html).

## Data Flow

`PromptForm → submitUserMessage → runAgent (model ⇄ tools) → text, widgets, sources`

## Core Modules

| File | Job |
|---|---|
| `lib/agent/agent.ts` | System prompt, tools, agent loop, history trimming, error messages |
| `lib/agent/finnhub.ts` | Quote, fundamentals and news from Finnhub |
| `lib/agent/grounding.ts` | Finds numbers in an answer that the data does not support |
| `lib/chat/actions.tsx` | Server action: streams the agent's output into the chat |
| `lib/observability/laminar.ts` | Local-only Laminar tracing, started by the first reply |
| `evals/` | Questions, grader and runner for `npm run eval` |

---

## Components

### Layout & Shell

#### `app/layout.tsx` — Root Layout
- Sets font variables: `GeistSans`, `GeistMono`
- Wraps everything in `<Providers>` (next-themes) and `<Header>`
- Sets global `metadata` and `viewport` (theme color)
- `<ThemeToggle>` is present but commented out

#### `components/header.tsx` — Header
- Sticky, glassmorphic top bar (`backdrop-blur-xl`, gradient background)
- Left side: StockBot name + "Start New Chat" link (`/new`)
- Right side: **ThemeToggle** (sun/moon icon button) + GitHub repository link with icon

#### `components/providers.tsx`
- Thin wrapper around `next-themes` `ThemeProvider`

#### `components/footer.tsx`
- Disclaimer footer text (rendered inside `ChatPanel`)

---

### Chat Components

#### `components/chat.tsx` — Chat Orchestrator *(client)*
The root chat component. Responsibilities:
- Reads `useUIState()` and `useAIState()` from RSC context
- Handles URL rewriting on first message (`/chat/:id`)
- Triggers router refresh after 2nd message (title update)
- Persists `newChatId` to localStorage
- Shows `<MissingApiKeyBanner>` or `<TickerTape>` at the top depending on state
- Delegates rendering to `<ChatList>` and input to `<ChatPanel>`
- Uses `useScrollAnchor()` for auto-scroll behavior

#### `components/chat-list.tsx`
- Maps over `messages` (UIState) and renders each `display` node

#### `components/chat-panel.tsx` *(client)*
- Fixed bottom panel
- Shows 2–6 **example prompt chips** (randomised on mount, responsive grid)
- Clicking a chip calls `submitUserMessage` directly
- Contains `<PromptForm>` and `<FooterText>`

#### `components/prompt-form.tsx` *(client)*
- Auto-resizing textarea (`react-textarea-autosize`)
- Enter to submit (via `useEnterSubmit` hook)
- Calls `submitUserMessage` and updates UIState optimistically

#### `components/empty-screen.tsx`
- Shown when `messages.length === 0`
- Displays the StockBot tagline and brief feature list

#### `components/missing-api-key-banner.tsx`
- Shows a warning if `GROQ_API_KEY` is not set

#### `components/button-scroll-to-bottom.tsx`
- Floating button that appears when not at bottom of scroll

#### `components/markdown.tsx`
- Wraps `react-markdown` with `remarkGfm` plugin

---

### Stock / TradingView Widgets

All widgets in `components/tradingview/` follow the same pattern:
1. A React functional component that accepts props (usually `symbol` or `props`)
2. Uses `useEffect` to inject a `<script>` tag that initialises the TradingView widget
3. Renders a `<div>` as the widget mount point

| Component | TradingView Widget | Key Props |
|---|---|---|
| `StockChart` | `AdvancedChart` | `symbol`, `comparisonSymbols[]` |
| `StockPrice` | `SymbolOverview` | `props` (symbol string) |
| `StockFinancials` | `Financials` | `props` (symbol string) |
| `StockNews` | `Timeline` | `props` (symbol string) |
| `StockScreener` | `ScreenerWidget` | none |
| `MarketOverview` | `MarketOverview` | none |
| `MarketHeatmap` | `MarketHeatMap` | none |
| `MarketTrending` | `HotLists` | none |
| `ETFHeatmap` | `ETFHeatMap` | none |
| `TickerTape` | `Ticker` | none (always AAPL, GOOGL, AMZN, NVDA, TSLA…) |

#### `components/stocks/message.tsx`
Defines the four message wrapper components:

| Component | Description |
|---|---|
| `UserMessage` | Right-aligned user bubble |
| `BotMessage` | Left-aligned streaming bot text (uses `useStreamableText`) |
| `BotCard` | Container for a TradingView widget response |
| `SpinnerMessage` | Spinner shown while a tool is generating |

---

### UI Primitives

`components/ui/` follows the shadcn/ui pattern — hand-owned copies of Radix UI components styled with Tailwind. Includes: `button`, `icons`, `sonner` (toast), `select`, `separator`, `tooltip`, `dialog`, `alert-dialog`, `dropdown-menu`, `label`, `switch`, `slot`.

---

## AI Tools Reference

| Tool | Returns |
|---|---|
| `get_quote` | Price, change, day range |
| `get_fundamentals` | Market cap, P/E, EPS, margins, 52-week range |
| `get_news` | Five newest headlines from the last 7 days |
| `show_widget` | chart, price, financials, news, screener, market_overview, market_heatmap, etf_heatmap, trending |

---

## Hooks

Located in `lib/hooks/`:

| Hook | File | Purpose |
|---|---|---|
| `useLocalStorage` | `use-local-storage.ts` | Typed get/set with localStorage, SSR-safe |
| `useScrollAnchor` | `use-scroll-anchor.tsx` | Tracks scroll position; exposes `isAtBottom`, `scrollToBottom`, and refs for `messagesRef`, `scrollRef`, `visibilityRef` |
| `useEnterSubmit` | `use-enter-submit.tsx` | Returns `formRef` + `onKeyDown` handler — submits on Enter, new line on Shift+Enter |
| `useCopyToClipboard` | `use-copy-to-clipboard.tsx` | Copies a string to clipboard; returns `{ isCopied, copyToClipboard }` |
| `useStreamableText` | `use-streamable-text.ts` | Reads a `StreamableValue<string>` and returns the accumulated string for progressive rendering |

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GROQ_API_KEY` | Yes | Chat model |
| `FINNHUB_API_KEY` | For data answers | Quotes, fundamentals, news |
| `GROQ_MODEL` | No | Another Groq model with tool calling |
| `APP_ENV` | No | `local` turns on Laminar tracing (so does `NODE_ENV=local` set in the shell) |
| `LMNR_PROJECT_API_KEY` | For tracing | Project key from the local Laminar UI |

---

## Scripts & Commands

```bash
# Development (Turbopack)
npm run dev         # or: pnpm dev

# Production build
npm run build
npm run start

# Preview (build + start)
npm run preview

# Linting
npm run lint
npm run lint:fix

# Tests and evals
npm test
npm run eval

# Type checking
npm run type-check

# Formatting
npm run format:write
npm run format:check
```

---

## Known Architectural Issues

- No per-user request limit.
- The UI still uses `ai/rsc`, which Vercel marks experimental.
- The 10 TradingView wrappers repeat the same script-loading code.
- `Chat`, `User` and `Session` types are unused.
